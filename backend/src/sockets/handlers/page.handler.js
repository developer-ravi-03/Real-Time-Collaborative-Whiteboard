import PageService from "../../modules/board/page.service.js";
import BoardService from "../../modules/board/board.service.js";
import RoomService from "../../modules/room/room.service.js";
import { emitCanvasInitialization } from "../utils/canvas.utils.js";
import { SOCKET_EVENTS } from "../constants/socket.events.js";
import {
  ensureJoinedRoom,
  ensureSameRoom,
} from "../utils/socket-auth.utils.js";

const PAGE_ACTIONS = new Set(["created", "updated", "deleted", "activated"]);

export default function registerPageEvents(io, socket) {
  // Existing page selection behaviour: keep this event separate from CRUD.
  socket.on(SOCKET_EVENTS.PAGE_CHANGE, async (data, callback) => {
    const acknowledge = typeof callback === "function" ? callback : () => {};

    try {
      const pageId =
        typeof data?.pageId === "string" ? data.pageId.trim() : "";

      if (!pageId) {
        return acknowledge({ success: false, message: "Page ID is required." });
      }

      const page = await PageService.getPage(pageId);

      if (!page) {
        return acknowledge({ success: false, message: "Page not found." });
      }

      if (!ensureJoinedRoom(socket, acknowledge)) return;
      if (!ensureSameRoom(socket, page.board.roomId, acknowledge)) return;

      emitCanvasInitialization(socket, page.board, page);
      return acknowledge({ success: true });
    } catch (error) {
      console.error("[Socket] Page change failed:", error);
      return acknowledge({
        success: false,
        message: error instanceof Error ? error.message : "Failed to load page.",
      });
    }
  });

  // REST is the source of truth. This event only notifies peers to refresh.
  socket.on(SOCKET_EVENTS.PAGE_CRUD_CHANGE, async (data, callback) => {
    const acknowledge = typeof callback === "function" ? callback : () => {};

    try {
      if (!ensureJoinedRoom(socket, acknowledge)) return;

      const boardId =
        typeof data?.boardId === "string" ? data.boardId.trim() : "";
      const pageId =
        typeof data?.pageId === "string" ? data.pageId.trim() : "";
      const action =
        typeof data?.action === "string" ? data.action.trim() : "";

      if (!boardId || !pageId) {
        return acknowledge({
          success: false,
          message: "Board ID and page ID are required.",
        });
      }

      if (!PAGE_ACTIONS.has(action)) {
        return acknowledge({
          success: false,
          message: "Invalid page action.",
        });
      }

      // The board remains available for all page CRUD actions, including delete.
      const board = await BoardService.getBoard(boardId);

      if (!board) {
        return acknowledge({ success: false, message: "Board not found." });
      }

      if (!ensureSameRoom(socket, board.roomId, acknowledge)) return;

      const membership = await RoomService.getMembership(
        socket.currentRoomId,
        socket.user.id,
      );

      if (!membership) {
        return acknowledge({ success: false, message: "Room membership required." });
      }

      // This socket event is only a notification channel, but it must still
      // enforce the same role boundaries as the REST mutation it represents.
      if (
        action === "created" &&
        !["OWNER", "ADMIN", "EDITOR"].includes(membership.role)
      ) {
        return acknowledge({ success: false, message: "You cannot create pages." });
      }

      if (
        action === "updated" &&
        !["OWNER", "ADMIN", "EDITOR"].includes(membership.role)
      ) {
        return acknowledge({ success: false, message: "You cannot update pages." });
      }

      if (
        action === "deleted" &&
        !["OWNER", "ADMIN"].includes(membership.role)
      ) {
        return acknowledge({ success: false, message: "You cannot delete pages." });
      }

      if (action === "activated") {
        if (!["OWNER", "ADMIN"].includes(membership.role)) {
          return acknowledge({
            success: false,
            message:
              "Only room owners and admins can activate a page for viewers.",
          });
        }

        const presenterState = await RoomService.getPresenterState(
          socket.currentRoomId,
          io.sockets.adapter.rooms.get(socket.currentRoomId)
            ? await io.in(socket.currentRoomId).fetchSockets().then((clients) => clients.map((client) => ({ userId: client.user.id })))
            : [],
        );

        if (presenterState?.presenterUserId !== socket.user.id || !presenterState.presenterOnline) {
          return acknowledge({ success: false, message: "Only the active presenter can switch the page for viewers." });
        }

        const page = await PageService.getPage(pageId);

        if (!page || page.boardId !== boardId) {
          return acknowledge({
            success: false,
            message: "Page does not belong to this board.",
          });
        }
      }

      if (action === "activated") {
        const saved = await RoomService.updatePresenterPage(
          socket.currentRoomId,
          socket.user.id,
          boardId,
          pageId,
        );
        if (!saved) {
          return acknowledge({ success: false, message: "Presenter changed. Please retry." });
        }
        const presenter = await RoomService.getPresenterState(
          socket.currentRoomId,
          await io.in(socket.currentRoomId).fetchSockets().then((clients) => clients.map((client) => ({ userId: client.user.id }))),
        );
        io.to(socket.currentRoomId).emit(SOCKET_EVENTS.PRESENTER_UPDATE, presenter);
      } else {
        socket.to(socket.currentRoomId).emit(SOCKET_EVENTS.PAGE_CRUD_CHANGED, {
          boardId,
          pageId,
          action,
          userId: socket.user.id,
        });
      }

      return acknowledge({ success: true });
    } catch (error) {
      console.error("[Socket] Page CRUD broadcast failed:", error);
      return acknowledge({
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to broadcast page change.",
      });
    }
  });
}
