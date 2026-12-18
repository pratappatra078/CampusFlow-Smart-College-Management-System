import { Router } from "express";
import mongoose from "mongoose";
import { ForumPost } from "../models/ForumPost.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import {
  createForumCommentSchema,
  createForumPostSchema,
  formatZodError,
} from "../utils/validation.js";

const router = Router();

function serializePost(post, currentUserId) {
  const likesArr = Array.isArray(post.likes) ? post.likes : [];
  return {
    id: post._id.toString(),
    title: post.title,
    content: post.content,
    category: post.category,
    courseCode: post.courseCode,
    isPinned: Boolean(post.isPinned),
    likesCount: likesArr.length,
    likedByMe: likesArr.some((id) => id.toString() === currentUserId),
    author: post.authorId
      ? {
          id: post.authorId._id.toString(),
          name: post.authorId.name,
          role: post.authorId.role,
          department: post.authorId.department,
          avatarColor: post.authorId.avatarColor || "indigo",
        }
      : { id: "", name: "Unknown", role: "STUDENT", avatarColor: "indigo" },
    comments: (post.comments || []).map((c) => ({
      id: c._id.toString(),
      text: c.text,
      createdAt: c.createdAt,
      author: c.authorId
        ? {
            id: c.authorId._id.toString(),
            name: c.authorId.name,
            role: c.authorId.role,
            avatarColor: c.authorId.avatarColor || "indigo",
          }
        : { id: "", name: "Unknown", role: "STUDENT", avatarColor: "indigo" },
    })),
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
  };
}

router.get("/", authenticate, async (req, res) => {
  try {
    const category = String(req.query.category || "").trim();
    const search = String(req.query.search || "").trim().toLowerCase();

    const filter = {};
    if (category && category !== "ALL") filter.category = category;

    const posts = await ForumPost.find(filter)
      .populate("authorId", "name role department avatarColor")
      .populate("comments.authorId", "name role avatarColor")
      .sort({ isPinned: -1, createdAt: -1 })
      .lean();

    let formatted = posts.map((p) => serializePost(p, req.user.userId));
    if (search) {
      formatted = formatted.filter(
        (p) =>
          p.title.toLowerCase().includes(search) ||
          p.content.toLowerCase().includes(search) ||
          (p.courseCode && p.courseCode.toLowerCase().includes(search)) ||
          p.author.name.toLowerCase().includes(search)
      );
    }

    return res.json({ posts: formatted });
  } catch (error) {
    console.error("GET /api/forum error:", error);
    return res.status(500).json({ error: "Failed to load forum posts" });
  }
});

router.post("/", authenticate, async (req, res) => {
  try {
    const parsed = createForumPostSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const created = await ForumPost.create({
      title: parsed.data.title,
      content: parsed.data.content,
      category: parsed.data.category,
      courseCode: parsed.data.courseCode ? parsed.data.courseCode.toUpperCase() : null,
      authorId: req.user.userId,
    });

    const populated = await ForumPost.findById(created._id)
      .populate("authorId", "name role department avatarColor")
      .populate("comments.authorId", "name role avatarColor")
      .lean();

    return res.status(201).json({ post: serializePost(populated, req.user.userId) });
  } catch (error) {
    console.error("POST /api/forum error:", error);
    return res.status(500).json({ error: "Failed to create discussion post" });
  }
});

router.post("/:id/like", authenticate, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid post ID" });
    }
    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: "Discussion post not found" });
    }

    const userId = req.user.userId;
    const alreadyLiked = post.likes.some((id) => id.toString() === userId);
    if (alreadyLiked) {
      post.likes = post.likes.filter((id) => id.toString() !== userId);
    } else {
      post.likes.push(userId);
    }
    await post.save();

    return res.json({
      likesCount: post.likes.length,
      likedByMe: !alreadyLiked,
    });
  } catch (error) {
    console.error("POST /api/forum/:id/like error:", error);
    return res.status(500).json({ error: "Failed to update like" });
  }
});

router.post("/:id/comments", authenticate, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid post ID" });
    }
    const parsed = createForumCommentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error.issues) });
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: "Discussion post not found" });
    }

    post.comments.push({
      authorId: req.user.userId,
      text: parsed.data.text,
    });
    await post.save();

    const populated = await ForumPost.findById(post._id)
      .populate("authorId", "name role department avatarColor")
      .populate("comments.authorId", "name role avatarColor")
      .lean();

    return res.status(201).json({ post: serializePost(populated, req.user.userId) });
  } catch (error) {
    console.error("POST /api/forum/:id/comments error:", error);
    return res.status(500).json({ error: "Failed to post reply" });
  }
});

router.patch("/:id/pin", authenticate, authorizeRoles("ADMIN", "TEACHER"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid post ID" });
    }
    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: "Discussion post not found" });
    }
    post.isPinned = !post.isPinned;
    await post.save();
    return res.json({ isPinned: post.isPinned });
  } catch (error) {
    console.error("PATCH /api/forum/:id/pin error:", error);
    return res.status(500).json({ error: "Failed to pin post" });
  }
});

router.delete("/:id", authenticate, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid post ID" });
    }
    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ error: "Discussion post not found" });
    }

    const isOwner = post.authorId.toString() === req.user.userId;
    const isStaff = req.user.role === "ADMIN" || req.user.role === "TEACHER";
    if (!isOwner && !isStaff) {
      return res.status(403).json({ error: "Not authorized to delete this post" });
    }

    await ForumPost.findByIdAndDelete(post._id);
    return res.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/forum/:id error:", error);
    return res.status(500).json({ error: "Failed to delete post" });
  }
});

export default router;
