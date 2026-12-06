const express = require('express');
const { body } = require('express-validator');
const noteController = require('../controllers/noteController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

const createNoteValidation = [
  body('clientId').notEmpty().withMessage('Client is required'),
  body('type')
    .isIn(['private', 'shared'])
    .withMessage('Note type must be private or shared'),
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Note title is required')
    .isLength({ max: 150 }),
  body('content').notEmpty().withMessage('Note content is required'),
];

const updateNoteValidation = [
  body('type')
    .optional()
    .isIn(['private', 'shared'])
    .withMessage('Note type must be private or shared'),
  body('title').optional().trim().notEmpty().isLength({ max: 150 }),
  body('content').optional().notEmpty(),
];

// Client-facing shared-only routes (private notes are NEVER returned)
router.get('/shared', noteController.getSharedNotesForClient);
router.get('/shared/:id', noteController.getSharedNoteByIdForClient);

// Therapist-authenticated routes
router.get('/', authMiddleware, noteController.listNotes);
router.post('/', authMiddleware, createNoteValidation, noteController.createNote);
router.put('/:id', authMiddleware, updateNoteValidation, noteController.updateNote);
router.delete('/:id', authMiddleware, noteController.deleteNote);

module.exports = router;
