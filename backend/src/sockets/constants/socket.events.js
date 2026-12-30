export const SOCKET_EVENTS = {
  /* ---------------- Room ---------------- */

  ROOM_JOIN: "room:join",

  ROOM_LEAVE: "room:leave",

  ROOM_DELETED: "room:deleted",

  /* ---------------- Presence ---------------- */

  PRESENCE_GET: "presence:get",

  PRESENCE_UPDATE: "presence:update",

  PRESENTER_CLAIM: "presenter:claim",
  PRESENTER_RELEASE: "presenter:release",

  PRESENTER_UPDATE: "presenter:update",

  /* ---------------- Canvas ---------------- */

  CANVAS_INIT: "canvas:init",

  CANVAS_UPDATE: "canvas:update",

  CANVAS_UPDATED: "canvas:updated",

  CANVAS_SAVE: "canvas:save",

  /* ---------------- Pages ---------------- */

  PAGE_CHANGE: "page:change",

  PAGE_CRUD_CHANGE: "page:crud-change",

  PAGE_CRUD_CHANGED: "page:crud-changed",

  /* ---------------- Boards ---------------- */

  BOARD_CHANGE: "board:change",

  BOARD_CHANGED: "board:changed",

  /* ---------------- Members ---------------- */

  MEMBER_ROLE_CHANGE: "member:role-change",

  MEMBER_ROLE_CHANGED: "member:role-changed",

  MEMBER_REMOVE: "member:remove",

  MEMBER_REMOVED: "member:removed",

  /* ---------------- Sessions ---------------- */

  SESSION_CLOSE: "session:close",

  SESSION_CLOSED: "session:closed",

  SESSION_REOPEN: "session:reopen",

  SESSION_REOPENED: "session:reopened",
};
