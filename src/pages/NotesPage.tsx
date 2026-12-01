import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { AlertCircle, Edit2, FileText, Loader2, Plus, RotateCcw, Save, Search, Sparkles, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDynamicToasts } from '../context/ToastContext';
import { ConfirmationModal } from '../components/ConfirmationModal';
import { noteService } from '../services/noteService';
import type { CreateNoteInput, Note, UpdateNoteInput } from '../types/database.types';
import { formatDateTime } from '../utils/dateUtils';
import { clearNoteDraft, loadNoteDraft, NEW_NOTE_DRAFT_ID, saveNoteDraft, type NoteDraft } from '../utils/noteDraftStorage';
import { AnimatedModal, AnimatedNumber, EASE_EXPO, SPRING_GENTLE, SPRING_SNAPPY } from '../components/MotionPrimitives';

const NOTE_THEMES = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'violet'] as const;
type NoteTheme = (typeof NOTE_THEMES)[number];

function getNoteTheme(id: string): NoteTheme {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return NOTE_THEMES[Math.abs(hash) % NOTE_THEMES.length];
}

function getWordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export const NotesPage: React.FC = () => {
  const { user } = useAuth();
  const { showAppreciation } = useDynamicToasts();
  const userId = user?.id;
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [newDraft, setNewDraft] = useState<NoteDraft | null>(() => loadNoteDraft(userId, NEW_NOTE_DRAFT_ID));
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const hasAnimatedRef = useRef(false);

  const loadNotes = useCallback(async () => {
    try {
      setError(null);
      setNotes(await noteService.getNotes());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your notes could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setNewDraft(loadNoteDraft(userId, NEW_NOTE_DRAFT_ID));
    void loadNotes();
  }, [userId, loadNotes]);

  const draftId = editing?.id ?? NEW_NOTE_DRAFT_ID;
  const visibleNotes = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return notes.filter((note) => !query || note.title.toLocaleLowerCase().includes(query) || note.content.toLocaleLowerCase().includes(query));
  }, [notes, search]);

  // GSAP staggered waterfall entrance on initial load
  useEffect(() => {
    if (loading || hasAnimatedRef.current || !gridRef.current || visibleNotes.length === 0) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const cards = gridRef.current.querySelectorAll('.note-card');
    if (!cards.length) return;
    hasAnimatedRef.current = true;

    gsap.fromTo(
      cards,
      { opacity: 0, y: 24, scale: 0.95 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.48,
        stagger: 0.06,
        ease: 'power3.out',
        clearProps: 'transform',
      }
    );
  }, [loading, visibleNotes.length]);

  const openCreate = () => {
    setEditing(null);
    const draft = loadNoteDraft(userId, NEW_NOTE_DRAFT_ID);
    setTitle(draft?.title ?? '');
    setContent(draft?.content ?? '');
    setDraftRestored(Boolean(draft));
    setFormError(null);
    setFormOpen(true);
  };
  const openEdit = (note: Note) => {
    setEditing(note);
    const draft = loadNoteDraft(userId, note.id);
    setTitle(draft?.title ?? note.title);
    setContent(draft?.content ?? note.content);
    setDraftRestored(Boolean(draft));
    setFormError(null);
    setFormOpen(true);
  };
  const closeEditor = () => {
    setNewDraft(loadNoteDraft(userId, NEW_NOTE_DRAFT_ID));
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
    setDraftRestored(false);
  };
  const updateTitle = (value: string) => {
    setTitle(value);
    const draft = saveNoteDraft(userId, draftId, value, content);
    if (!editing) setNewDraft(draft);
  };
  const updateContent = (value: string) => {
    setContent(value);
    const draft = saveNoteDraft(userId, draftId, title, value);
    if (!editing) setNewDraft(draft);
  };
  const discardDraft = () => {
    clearNoteDraft(userId, draftId);
    if (editing) {
      setTitle(editing.title);
      setContent(editing.content);
    } else {
      setTitle('');
      setContent('');
      setNewDraft(null);
    }
    setDraftRestored(false);
  };
  const discardNewDraft = (event: React.MouseEvent) => {
    event.stopPropagation();
    clearNoteDraft(userId, NEW_NOTE_DRAFT_ID);
    setNewDraft(null);
  };

  const saveNote = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    try {
      setSaving(true);
      const finalTitle = title.trim() || 'Untitled Note';
      if (editing) {
        const updates: UpdateNoteInput = { title: finalTitle, content: content.trim() };
        await noteService.updateNote(editing.id, updates);
        clearNoteDraft(userId, editing.id);
      } else {
        const input: CreateNoteInput = { title: finalTitle, content: content.trim() };
        await noteService.createNote(input);
        clearNoteDraft(userId, NEW_NOTE_DRAFT_ID);
        setNewDraft(null);
        showAppreciation(finalTitle);
      }
      closeEditor();
      await loadNotes();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'This note could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      setIsDeleting(true);
      await noteService.deleteNote(deleting.id);
      clearNoteDraft(userId, deleting.id);
      setDeleting(null);
      await loadNotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This note could not be deleted.');
    } finally {
      setIsDeleting(false);
    }
  };

  const hasDraftInput = Boolean(title.trim() || content.trim());
  const editorWords = getWordCount(content);

  return (
    <div className="page-stack notes-page">
      <motion.div
        className="page-heading"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: EASE_EXPO }}
      >
        <div>
          <div className="notes-eyebrow-row">
            <h1>Notes</h1>
            {!loading && (
              <motion.span
                className="notes-count-pill"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={SPRING_SNAPPY}
              >
                <Sparkles size={12} />
                <AnimatedNumber value={notes.length} /> {notes.length === 1 ? 'note' : 'notes'}
              </motion.span>
            )}
          </div>
          <p>Quick scratchpad for meeting notes, ideas, and daily reflections.</p>
        </div>
        <motion.button
          className="button-primary notes-desktop-cta"
          type="button"
          onClick={openCreate}
          whileHover={{ y: -1.5 }}
          whileTap={{ scale: 0.95 }}
          transition={SPRING_SNAPPY}
        >
          <Plus />{newDraft ? 'Resume draft' : 'New note'}
        </motion.button>
      </motion.div>

      <AnimatePresence>
        {error && (
          <motion.div
            className="error-panel"
            role="alert"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={SPRING_SNAPPY}
          >
            <AlertCircle />
            <span>{error}</span>
            <button className="button-quiet" type="button" onClick={() => void loadNotes()}>Try again</button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {newDraft && (
          <motion.article
            className="draft-card"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={SPRING_SNAPPY}
            whileHover={{ y: -1 }}
          >
            <button type="button" className="draft-main" onClick={openCreate}>
              <span className="draft-tag"><Save />Unsaved local draft</span>
              <strong>{newDraft.title || 'Untitled draft'}</strong>
              <span className="draft-preview">{newDraft.content || 'Click to resume editing.'}</span>
            </button>
            <div className="draft-side">
              <span>{formatDateTime(newDraft.savedAt)}</span>
              <motion.button type="button" className="button-quiet" onClick={discardNewDraft} whileTap={{ scale: 0.94 }}>
                Discard
              </motion.button>
            </div>
          </motion.article>
        )}
      </AnimatePresence>

      <div className="notes-toolbar">
        <p className="tabular-nums">
          {loading
            ? 'Loading notes…'
            : search
              ? `${visibleNotes.length} matching ${visibleNotes.length === 1 ? 'note' : 'notes'}`
              : 'Tap any note to read or edit'}
        </p>
        <label className="task-search notes-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search notes…"
            aria-label="Search notes"
          />
          <AnimatePresence>
            {search && (
              <motion.button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7 }}
                transition={SPRING_SNAPPY}
              >
                <X size={13} />
              </motion.button>
            )}
          </AnimatePresence>
        </label>
      </div>

      {loading ? (
        <div className="notes-grid">
          {[1, 2, 3].map((item) => (
            <div key={item} className="note-skeleton">
              <span className="skeleton" />
              <span className="skeleton" />
              <span className="skeleton" />
            </div>
          ))}
        </div>
      ) : visibleNotes.length === 0 ? (
        <motion.div
          className="panel"
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={SPRING_GENTLE}
        >
          <div className="empty-state">
            <FileText />
            <strong>{search ? 'No notes found' : 'No notes yet'}</strong>
            <p>{search ? 'Try a different search term.' : 'Capture ideas, checklists, or meeting notes.'}</p>
            {!search && (
              <motion.button
                type="button"
                className="button-primary"
                onClick={openCreate}
                whileTap={{ scale: 0.95 }}
              >
                <Plus />New note
              </motion.button>
            )}
          </div>
        </motion.div>
      ) : (
        <div ref={gridRef} className="notes-grid">
          <AnimatePresence initial={false}>
            {visibleNotes.map((note) => {
              const hasEditDraft = Boolean(loadNoteDraft(userId, note.id));
              const theme = getNoteTheme(note.id);
              const words = getWordCount(note.content);
              return (
                <motion.article
                  className={`note-card note-theme-${theme}`}
                  key={note.id}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.16, ease: EASE_EXPO }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.985 }}
                >
                  <span className="note-accent-bar" aria-hidden="true" />
                  <button className="note-open" type="button" onClick={() => openEdit(note)} aria-label={`Open note ${note.title}`}>
                    <span className="note-title-line">
                      <strong>{note.title || 'Untitled Note'}</strong>
                      <span className="note-badges">
                        {hasEditDraft && <i>Draft</i>}
                        <span className="note-word-pill">{words}w</span>
                      </span>
                    </span>
                    <span className="note-content">{note.content || 'Empty note'}</span>
                  </button>
                  <div className="note-footer">
                    <span className="tabular-nums">Updated {formatDateTime(note.updated_at)}</span>
                    <motion.button
                      type="button"
                      className="icon-button"
                      onClick={() => openEdit(note)}
                      aria-label={`Edit ${note.title}`}
                      whileHover={{ scale: 1.12 }}
                      whileTap={{ scale: 0.88 }}
                    >
                      <Edit2 />
                    </motion.button>
                    <motion.button
                      type="button"
                      className="icon-button danger-action"
                      onClick={() => setDeleting(note)}
                      aria-label={`Delete ${note.title}`}
                      whileHover={{ scale: 1.12 }}
                      whileTap={{ scale: 0.88 }}
                    >
                      <Trash2 />
                    </motion.button>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Mobile Floating Action Button */}
      <motion.button
        type="button"
        className="notes-mobile-fab"
        onClick={openCreate}
        aria-label={newDraft ? 'Resume note draft' : 'Create new note'}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileTap={{ scale: 0.9 }}
        transition={SPRING_SNAPPY}
      >
        <Plus size={20} />
        <span>{newDraft ? 'Resume draft' : 'New note'}</span>
      </motion.button>

      <AnimatedModal
        isOpen={formOpen}
        onClose={closeEditor}
        className="editor-modal note-editor"
        ariaLabelledBy="note-editor-title"
      >
        <div className="editor-header">
          <div>
            <div className="eyebrow">Note</div>
            <h2 id="note-editor-title">{editing ? 'Edit note' : 'New note'}</h2>
            <p className="autosave-hint">
              <span className="autosave-dot" aria-hidden="true" />
              <Save />
              {draftRestored
                ? 'Draft restored from local storage'
                : hasDraftInput
                  ? `Draft saved locally · ${editorWords} ${editorWords === 1 ? 'word' : 'words'}`
                  : 'Auto-saves locally as you type'}
            </p>
          </div>
          <motion.button
            className="icon-button"
            type="button"
            onClick={closeEditor}
            aria-label="Close note editor"
            whileTap={{ scale: 0.9 }}
          >
            <X />
          </motion.button>
        </div>
        {formError && <div className="error-panel" role="alert"><AlertCircle /><span>{formError}</span></div>}
        <form className="editor-form" onSubmit={(event) => void saveNote(event)}>
          <label className="field-label">
            Title
            <input
              className="field-input"
              autoFocus
              maxLength={180}
              value={title}
              onChange={(event) => updateTitle(event.target.value)}
              placeholder="Note title"
            />
          </label>
          <label className="field-label">
            Content
            <textarea
              className="field-textarea note-textarea"
              rows={10}
              value={content}
              onChange={(event) => updateContent(event.target.value)}
              placeholder="Write your note…"
            />
          </label>
          <div className="editor-actions editor-actions-split">
            {hasDraftInput ? (
              <motion.button className="button-quiet" type="button" onClick={discardDraft} whileTap={{ scale: 0.94 }}>
                <RotateCcw />{editing ? 'Reset changes' : 'Clear draft'}
              </motion.button>
            ) : <span />}
            <div className="editor-actions">
              <motion.button className="button-secondary" type="button" onClick={closeEditor} whileTap={{ scale: 0.96 }}>
                Cancel
              </motion.button>
              <motion.button className="button-primary" type="submit" disabled={saving} whileTap={{ scale: 0.96 }}>
                {saving && <Loader2 className="animate-spin" />}
                {editing ? 'Save note' : 'Create note'}
              </motion.button>
            </div>
          </div>
        </form>
      </AnimatedModal>

      <ConfirmationModal
        isOpen={Boolean(deleting)}
        title="Delete note?"
        message={`“${deleting?.title || 'Untitled Note'}” will be permanently removed.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        isDangerous
        isLoading={isDeleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
};
