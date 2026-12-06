const SessionNote = require('../models/SessionNote');

/**
 * Defense-in-depth serializer for client-facing note responses.
 * Strictly strips any note that is not explicitly marked 'shared'.
 */
function serializeClientNote(note) {
  if (!note || note.type !== 'shared') {
    return null;
  }
  return {
    id: note._id,
    title: note.title,
    content: note.content,
    sessionId: note.sessionId,
    type: 'shared',
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
}

/**
 * Returns all notes (private + shared) for the owning therapist.
 */
async function getNotesForTherapist({ therapistId, clientId = null, sessionId = null }) {
  const query = { therapistId };
  if (clientId) query.clientId = clientId;
  if (sessionId) query.sessionId = sessionId;

  return SessionNote.find(query)
    .populate('clientId', 'name email')
    .populate('sessionId', 'dateTime duration mode')
    .sort({ createdAt: -1 })
    .lean();
}

/**
 * Returns ONLY shared notes for client-facing routes.
 * Enforces { type: 'shared' } at both the DB query and serializer levels.
 */
async function getSharedNotesForClient({ therapistId, clientId, sessionId = null }) {
  const query = {
    therapistId,
    clientId,
    type: 'shared',
  };
  if (sessionId) {
    query.sessionId = sessionId;
  }

  const notes = await SessionNote.find(query)
    .sort({ createdAt: -1 })
    .lean();

  return notes.map(serializeClientNote).filter(Boolean);
}

/**
 * Looks up a single shared note by ID for a verified client.
 * Never returns a private note even if the caller guesses its ObjectId.
 */
async function getSharedNoteByIdForClient({ noteId, therapistId, clientId }) {
  const note = await SessionNote.findOne({
    _id: noteId,
    therapistId,
    clientId,
    type: 'shared',
  }).lean();

  return serializeClientNote(note);
}

module.exports = {
  serializeClientNote,
  getNotesForTherapist,
  getSharedNotesForClient,
  getSharedNoteByIdForClient,
};
