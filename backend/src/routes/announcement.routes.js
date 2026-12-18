import { Router } from "express";
import mongoose from "mongoose";
import { Announcement } from "../models/Announcement.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { getOrSetCache, invalidateCachePrefix } from "../utils/cache.js";
import {
  createAnnouncementSchema,
  formatZodError,
} from "../utils/validation.js";

const router = Router();

router.get("/", authenticate, async (req, res) => {
  try {
    const cacheKey = `announcements:${req.user.role}`;
    const announcements = await getOrSetCache(cacheKey, 30_000, async () => {
      const filter = {};
      if (req.user.role === "STUDENT") {
        filter.audience = { $in: ["ALL", "STUDENTS"] };
      } else if (req.user.role === "TEACHER") {
        filter.audience = { $in: ["ALL", "TEACHERS"] };
      }

      const items = await Announcement.find(filter)
        .populate("authorId", "name role")
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();

      return items.map((a) => ({
        id: a._id.toString(),
        title: a.title,
        body: a.body,
        priority: a.priority,
        audience: a.audience,
        eventDate: a.eventDate,
        createdAt: a.createdAt,
        author: a.authorId
          ? {
              id: a.authorId._id.toString(),
              name: a.authorId.name,
              role: a.authorId.role,
            }
          : { id: "", name: "Administration", role: "ADMIN" },
      }));
    });

    return res.json({ announcements });
  } catch (error) {
    console.error("GET /api/announcements error:", error);
    return res.status(500).json({ error: "Failed to fetch announcements" });
  }
});

router.post("/", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    const parsed = createAnnouncementSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const created = await Announcement.create({
      title: parsed.data.title,
      body: parsed.data.body,
      priority: parsed.data.priority,
      audience: parsed.data.audience,
      eventDate: parsed.data.eventDate ? new Date(parsed.data.eventDate) : null,
      authorId: req.user.userId,
    });

    invalidateCachePrefix("announcements:");

    return res.status(201).json({
      announcement: { ...created.toObject(), id: created._id.toString() },
    });
  } catch (error) {
    console.error("POST /api/announcements error:", error);
    return res.status(500).json({ error: "Failed to publish announcement" });
  }
});

router.delete("/:id", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid announcement ID" });
    }
    const item = await Announcement.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: "Announcement not found" });
    }
    if (
      req.user.role !== "ADMIN" &&
      item.authorId.toString() !== req.user.userId
    ) {
      return res
        .status(403)
        .json({ error: "You can only delete announcements you created" });
    }
    await Announcement.findByIdAndDelete(item._id);
    invalidateCachePrefix("announcements:");
    return res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/announcements/:id error:", error);
    return res.status(500).json({ error: "Failed to delete announcement" });
  }
});

export default router;
