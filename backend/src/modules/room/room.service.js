import db from "../../lib/db.js";

class RoomService {
  /* -------------------------------------------------------------------------- */
  /*                           Generate Unique Slug                             */
  /* -------------------------------------------------------------------------- */

  async generateUniqueSlug(name, ignoreRoomId = null) {
    const baseSlug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    let slug = baseSlug;
    let counter = 1;

    while (true) {
      const existingRoom = await db.room.findUnique({
        where: {
          slug,
        },
      });

      // slug available
      if (!existingRoom) {
        return slug;
      }

      // same room → keep same slug
      if (ignoreRoomId && existingRoom.id === ignoreRoomId) {
        return slug;
      }

      counter++;
      slug = `${baseSlug}-${counter}`;
    }
  }

  /* -------------------------------------------------------------------------- */
  /*                         Generate Unique Room Code                          */
  /* -------------------------------------------------------------------------- */

  async generateUniqueRoomCode(length = 6) {
    const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

    while (true) {
      let roomCode = "";

      for (let i = 0; i < length; i++) {
        roomCode += characters.charAt(
          Math.floor(Math.random() * characters.length),
        );
      }

      const exists = await db.room.findUnique({
        where: {
          roomCode,
        },
      });

      if (!exists) {
        return roomCode;
      }
    }
  }

  /* -------------------------------------------------------------------------- */
  /*                              Create Room                                   */
  /* -------------------------------------------------------------------------- */

  async createRoom(userId, roomData) {
    const slug = await this.generateUniqueSlug(roomData.name);

    const roomCode = await this.generateUniqueRoomCode();

    return await db.$transaction(async (tx) => {
      // Create Room
      const room = await tx.room.create({
        data: {
          name: roomData.name,
          description: roomData.description,
          visibility: roomData.visibility,
          slug,
          roomCode,
          ownerId: userId,
          presenterUserId: userId,
        },
      });

      // Add Owner as Member
      await tx.roomMember.create({
        data: {
          roomId: room.id,
          userId,
          role: "OWNER",
        },
      });

      // Return complete room
      return await tx.room.findUnique({
        where: {
          id: room.id,
        },

        include: {
          owner: true,

          memberships: {
            include: {
              user: true,
            },
          },
        },
      });
    });
  }

  /* -------------------------------------------------------------------------- */
  /*                              Get Basic Room                                */
  /* -------------------------------------------------------------------------- */

  async getRoom(roomId) {
    return await db.room.findUnique({
      where: {
        id: roomId,
      },

      select: {
        id: true,
        ownerId: true,
        visibility: true,
        slug: true,
        roomCode: true,
      },
    });
  }

  /**
   * Get all rooms of logged-in user
   */
  async getMyRooms(userId) {
    return await db.room.findMany({
      where: {
        memberships: {
          some: {
            userId,
          },
        },
      },

      select: {
        id: true,
        name: true,
        slug: true,
        roomCode: true,

        description: true,
        thumbnail: true,
        visibility: true,

        isSessionActive: true,

        createdAt: true,
        updatedAt: true,

        owner: {
          select: {
            id: true,
            displayName: true,
            imageUrl: true,
          },
        },

        memberships: {
          where: {
            userId,
          },

          select: {
            role: true,
          },
        },

        _count: {
          select: {
            memberships: true,
          },
        },
      },

      orderBy: {
        updatedAt: "desc",
      },
    });
  }

  /**
   * Get Room Details
   */
  async getRoomDetails(roomId) {
    return await db.room.findUnique({
      where: {
        id: roomId,
      },

      include: {
        owner: {
          select: {
            id: true,
            displayName: true,
            imageUrl: true,
          },
        },

        memberships: {
          select: {
            id: true,
            role: true,
            userId: true,
            joinedAt: true,

            user: {
              select: {
                id: true,
                displayName: true,
                username: true,
                imageUrl: true,
              },
            },
          },
        },

        boards: {
          include: {
            createdBy: {
              select: {
                id: true,
                displayName: true,
                imageUrl: true,
              },
            },

            _count: {
              select: {
                pages: true,
              },
            },
          },

          orderBy: {
            updatedAt: "desc",
          },
        },

        _count: {
          select: {
            memberships: true,
          },
        },
      },
    });
  }

  /**
   * Get membership of a user in a room
   */
  async getPresenterState(roomId, onlineUsers = []) {
    const room = await db.room.findUnique({
      where: { id: roomId },
      select: {
        ownerId: true,
        presenterUserId: true,
        presenterBoardId: true,
        presenterPageId: true,
        memberships: {
          where: { role: { in: ["OWNER", "ADMIN"] } },
          orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
          select: { userId: true, role: true, joinedAt: true },
        },
      },
    });

    if (!room) return null;

    const onlineIds = new Set(onlineUsers.map((user) => user.userId));
    const eligiblePresenterIds = new Set(
      room.memberships.map((member) => member.userId),
    );

    // A user who was demoted/removed must never retain presenter privileges.
    let presenterUserId = eligiblePresenterIds.has(room.presenterUserId)
      ? room.presenterUserId
      : null;
    let presenterBoardId =
      presenterUserId === room.presenterUserId ? room.presenterBoardId : null;
    let presenterPageId =
      presenterUserId === room.presenterUserId ? room.presenterPageId : null;

    let presenterOnline = Boolean(
      presenterUserId && onlineIds.has(presenterUserId),
    );

    const currentPresenterMembership = room.memberships.find(
      (member) => member.userId === presenterUserId,
    );

    // An explicit handover to the owner remains assigned to the owner even
    // while they are offline. Other disconnected/invalid presenters can still
    // use the normal owner-first online fallback.
    const preserveOfflineOwner =
      currentPresenterMembership?.role === "OWNER" && !presenterOnline;

    // If a non-owner presenter disconnects, prefer the online owner, then
    // the earliest joined online admin. Only one user is selected.
    if (!presenterOnline && !preserveOfflineOwner) {
      const onlineOwner = room.memberships.find(
        (member) => member.role === "OWNER" && onlineIds.has(member.userId),
      );
      const onlineAdmin = room.memberships.find(
        (member) => member.role === "ADMIN" && onlineIds.has(member.userId),
      );
      const nextPresenter = onlineOwner ?? onlineAdmin;

      if (nextPresenter) {
        presenterUserId = nextPresenter.userId;
        presenterBoardId = null;
        presenterPageId = null;
        presenterOnline = true;
      }
    }

    // Persist role invalidation and automatic handover. If nobody eligible is
    // online, retain a still-eligible offline presenter for reconnect recovery.
    if (
      presenterUserId !== room.presenterUserId ||
      presenterBoardId !== room.presenterBoardId ||
      presenterPageId !== room.presenterPageId
    ) {
      await db.room.update({
        where: { id: roomId },
        data: {
          presenterUserId,
          presenterBoardId,
          presenterPageId,
        },
      });
    }

    return {
      roomId,
      ownerId: room.ownerId,
      presenterUserId,
      presenterBoardId,
      presenterPageId,
      presenterOnline,
    };
  }

  async claimPresenter(roomId, userId) {
    return await db.room.update({
      where: { id: roomId },
      data: {
        presenterUserId: userId,
        presenterBoardId: null,
        presenterPageId: null,
      },
      select: {
        presenterUserId: true,
        presenterBoardId: true,
        presenterPageId: true,
      },
    });
  }

  async releasePresenter(roomId, userId) {
    const room = await db.room.findUnique({
      where: { id: roomId },
      select: { ownerId: true },
    });

    if (!room || room.ownerId === userId) {
      return null;
    }

    // Atomic compare-and-set: don't overwrite a takeover that happened
    // after this admin's initial request.
    const released = await db.room.updateMany({
      where: {
        id: roomId,
        ownerId: room.ownerId,
        presenterUserId: userId,
      },
      data: {
        presenterUserId: room.ownerId,
        presenterBoardId: null,
        presenterPageId: null,
      },
    });

    if (released.count !== 1) {
      return null;
    }

    return await db.room.findUnique({
      where: { id: roomId },
      select: {
        presenterUserId: true,
        presenterBoardId: true,
        presenterPageId: true,
      },
    });
  },

  async updatePresenterPage(roomId, userId, boardId, pageId) {
    const result = await db.room.updateMany({
      where: { id: roomId, presenterUserId: userId },
      data: { presenterBoardId: boardId, presenterPageId: pageId },
    });

    return result.count === 1;
  }

  async getMembership(roomId, userId) {
    return await db.roomMember.findUnique({
      where: {
        roomId_userId: {
          roomId,
          userId,
        },
      },
    });
  }

  /**
   * Update Room
   */
  async updateRoom(roomId, roomData) {
    const updateData = {};

    if (roomData.name !== undefined) {
      updateData.name = roomData.name;

      updateData.slug = await this.generateUniqueSlug(roomData.name, roomId);
    }

    if (roomData.description !== undefined) {
      updateData.description = roomData.description;
    }

    if (roomData.visibility !== undefined) {
      updateData.visibility = roomData.visibility;
    }

    if (roomData.thumbnail !== undefined) {
      updateData.thumbnail = roomData.thumbnail;
    }

    // Update room
    await db.room.update({
      where: {
        id: roomId,
      },
      data: updateData,
    });

    // Return complete RoomDetails structure
    return await this.getRoomDetails(roomId);
  }

  async getRoomMemberUserIds(roomId) {
    const memberships = await db.roomMember.findMany({
      where: {
        roomId,
      },

      select: {
        userId: true,
      },
    });

    return memberships.map((membership) => membership.userId);
  }

  /**
   * Delete Room
   */
  async deleteRoom(roomId) {
    return await db.room.delete({
      where: {
        id: roomId,
      },
    });
  }

  async closeSession(roomId) {
    return await db.room.update({
      where: {
        id: roomId,
      },

      data: {
        isSessionActive: false,
      },
    });
  }

  async reopenSession(roomId) {
    return await db.room.update({
      where: {
        id: roomId,
      },

      data: {
        isSessionActive: true,
      },
    });
  }
}

export default new RoomService();
