import { v2 as cloudinary } from 'cloudinary'
import { unlink } from 'fs/promises'
import prisma from '../../prisma/client.js'
import logger from '../logger.js'

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

/**
 * Upload file to Cloudinary and remove local temp file
 * @param {string} filePath - path to local temp file
 * @returns {string} - Cloudinary secure URL
 */
const uploadToCloudinary = async (filePath) => {
  const result = await cloudinary.uploader.upload(filePath, {
    folder: 'announcements',
  })
  // Remove temp file from disk
  await unlink(filePath)
  return result.secure_url
}

// GET /announcements
export const getAnnouncements = async (req, res) => {
  const search = req.query.search || ''
  const sort = req.query.sort || 'newest'
  const page = Number(req.query.page) || 1
  const perPage = 10
  const skip = (page - 1) * perPage
  const take = perPage

  const where = {}
  if (search.trim()) {
    where.title = {
      contains: search.trim()
    }
  }

  const orderBy = {
    createdAt: sort === 'oldest' ? 'asc' : 'desc'
  }

  const [announcements, total] = await Promise.all([
    prisma.announcement.findMany({
      where,
      orderBy,
      skip,
      take
    }),
    prisma.announcement.count({ where })
  ])

  const totalPages = Math.ceil(total / perPage)

  res.json({
    data: announcements,
    pagination: {
      total,
      page,
      totalPages,
      perPage
    }
  })
}

// GET /announcements/:id
export const getAnnouncementById = async (req, res) => {
  const id = Number(req.params.id)
  const announcement = await prisma.announcement.findUniqueOrThrow({
    where: { id }
  })
  res.json(announcement)
}

// POST /announcements
export const createAnnouncement = async (req, res) => {
  const { title, description, price, category, contactInfo } = req.body

  let imageUrl = null
  if (req.file) {
    imageUrl = await uploadToCloudinary(req.file.path)
    logger.info({ imageUrl }, 'Photo uploaded to Cloudinary')
  }

  const announcement = await prisma.announcement.create({
    data: {
      title: title.trim(),
      description: description.trim(),
      price: Number(price),
      category,
      contactInfo: contactInfo.trim(),
      imageUrl,
      userId: req.user.id
    }
  })

  logger.info({ announcementId: announcement.id, userId: req.user.id }, 'Announcement created')

  res.status(201).json(announcement)
}

// PATCH /announcements/:id
export const updateAnnouncement = async (req, res) => {
  const id = Number(req.params.id)

  const announcement = await prisma.announcement.findUnique({
    where: { id }
  })

  if (!announcement) {
    return res.status(404).json({ error: 'Announcement not found' })
  }

  // Ownership check
  if (announcement.userId !== req.user.id) {
    return res.status(403).json({ error: 'Access denied' })
  }

  const data = {}
  const fields = ['title', 'description', 'price', 'category', 'contactInfo']
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      if (typeof req.body[field] === 'string') {
        data[field] = req.body[field].trim()
      } else {
        data[field] = req.body[field]
      }
    }
  }

  // Handle image upload on update
  if (req.file) {
    data.imageUrl = await uploadToCloudinary(req.file.path)
    logger.info({ imageUrl: data.imageUrl, announcementId: id }, 'Photo uploaded to Cloudinary (update)')
  }

  const updatedAnnouncement = await prisma.announcement.update({
    where: { id },
    data
  })

  res.json(updatedAnnouncement)
}

// DELETE /announcements/:id
export const deleteAnnouncement = async (req, res) => {
  const id = Number(req.params.id)

  const announcement = await prisma.announcement.findUnique({
    where: { id }
  })

  if (!announcement) {
    return res.status(404).json({ error: 'Announcement not found' })
  }

  // Ownership check
  if (announcement.userId !== req.user.id) {
    return res.status(403).json({ error: 'Access denied' })
  }

  await prisma.announcement.delete({
    where: { id }
  })
  res.status(204).end()
}
