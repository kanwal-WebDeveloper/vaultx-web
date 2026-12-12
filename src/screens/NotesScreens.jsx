import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { NOTE_CATEGORIES, formatShortDate } from '../utils/vaultUtils';
import {
  ConfirmDeleteDialog,
  VaultXCard,
  VaultXDangerOutlinedButton,
  VaultXDropdownField,
  VaultXEmptyState,
  VaultXOutlinedButton,
  VaultXPrimaryButton,
  VaultXScreenHeader,
  VaultXSearchField,
  VaultXTextField,
} from '../components/VaultCommon';

/**
 * Important Notes screens (List, Masked Detail View, Form) for VaultX Web Edition.
 */
export function NotesListScreen({
  notes,
  searchQuery,
  onSearchChange,
  onSelectNote,
  onAddNew,
}) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = notes.filter(
    (n) =>
      !q ||
      n.title.toLowerCase().includes(q) ||
      n.category.toLowerCase().includes(q),
  );

  return (
    <div className="space-y-4">
      <VaultXScreenHeader
        title="Important Notes"
        icon={FileText}
        actions={
          <>
            <VaultXSearchField
              value={searchQuery}
              onChange={onSearchChange}
              placeholder="Search notes..."
              className="w-full sm:w-60"
              testId="notes-search-input"
            />
            <VaultXPrimaryButton
              leadingIcon={Plus}
              onClick={onAddNew}
              testId="add-note-button"
            >
              Add Note
            </VaultXPrimaryButton>
          </>
        }
      />

      {filtered.length === 0 ? (
        <VaultXEmptyState
          icon={FileText}
          title={notes.length === 0 ? 'No confidential notes yet' : 'No matching notes'}
          subtitle={
            notes.length === 0
              ? 'Store tax references, recovery checklists, or sensitive company records.'
              : 'Try adjusting your search query.'
          }
          actionLabel={notes.length === 0 ? 'Add Important Note' : 'Clear Search'}
          onAction={() => (notes.length === 0 ? onAddNew() : onSearchChange(''))}
        />
      ) : (
        <VaultXCard className="p-2 divide-y divide-vault-dividerSoft">
          {filtered.map((entry, idx) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onSelectNote(entry)}
              data-testid={`note-row-${entry.id}`}
              className={`w-full px-3.5 py-3.5 rounded-xl flex items-center gap-3.5 text-left hover:bg-vault-rowHighlight transition-colors ${
                idx === 0 ? 'bg-vault-rowHighlight' : ''
              }`}
            >
              <div className="w-11 h-11 rounded-xl bg-vault-surfaceTint flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-vault-royalIcon" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-[15px] font-bold text-vault-navyHeading truncate">
                    {entry.title}
                  </span>
                  {entry.isFavorite && (
                    <Star className="w-3.5 h-3.5 fill-vault-starGold text-vault-starGold shrink-0" />
                  )}
                </div>
                <div className="text-xs text-vault-slateBlue truncate">
                  •••••••••••••••••• &bull; Updated {formatShortDate(entry.updatedAt)}
                </div>
              </div>
              <span className="hidden sm:inline-block px-2.5 py-1 rounded-lg bg-vault-surfaceTint text-[11px] font-semibold text-vault-royalStart">
                {entry.category}
              </span>
              <Lock className="w-[18px] h-[18px] text-vault-royalStart shrink-0" />
              <ChevronRight className="w-5 h-5 text-vault-royalStart shrink-0" />
            </button>
          ))}
        </VaultXCard>
      )}
    </div>
  );
}

export function NoteDetailViewScreen({
  entry,
  onBack,
  onToggleFavorite,
  onCopy,
  onEdit,
  onDelete,
}) {
  const [contentVisible, setContentVisible] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    setContentVisible(false);
    setShowDeleteConfirm(false);
  }, [entry?.id]);

  if (!entry) {
    return (
      <VaultXEmptyState
        icon={FileText}
        title="Note not found"
        subtitle="This confidential note may have been removed."
        actionLabel="Go Back"
        onAction={onBack}
      />
    );
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <button
        type="button"
        onClick={onBack}
        data-testid="note-details-back"
        className="inline-flex items-center gap-2 text-sm font-semibold text-vault-royalStart hover:underline px-2 py-1.5 rounded-lg"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back</span>
      </button>

      <VaultXCard className="p-6 sm:p-7">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-vault-surfaceTint flex items-center justify-center shrink-0">
            <FileText className="w-7 h-7 text-vault-royalIcon" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-2xl font-bold text-vault-navyHeading truncate">
              {entry.title}
            </h2>
            <p className="text-sm text-vault-slateBlue truncate">
              {entry.category} &bull; Updated {formatShortDate(entry.updatedAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleFavorite(entry.id)}
            data-testid="note-favorite-button"
            aria-label="Toggle favorite"
            className="w-11 h-11 rounded-xl flex items-center justify-center hover:bg-vault-surfaceTint transition-colors"
          >
            <Star
              className={`w-6 h-6 ${
                entry.isFavorite
                  ? 'fill-vault-starGold text-vault-starGold'
                  : 'text-vault-slateBlue'
              }`}
            />
          </button>
        </div>

        <div className="mt-6 rounded-2xl border border-vault-borderCard bg-white p-5">
          <div className="flex items-center justify-between pb-3 border-b border-vault-dividerSoft">
            <h3 className="font-display text-base font-bold text-vault-navyHeading">
              Confidential Content
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setContentVisible((p) => !p)}
                data-testid="toggle-note-content-button"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold text-vault-royalBright hover:bg-vault-surfaceTint transition-colors"
              >
                {contentVisible ? (
                  <>
                    <EyeOff className="w-4 h-4" />
                    <span>Hide</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" />
                    <span>Reveal</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onCopy('Confidential Note', entry.content)}
                aria-label="Copy note content"
                className="w-10 h-10 rounded-lg flex items-center justify-center text-vault-royalStart hover:bg-vault-surfaceTint transition-colors"
              >
                <Copy className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-vault-rowHighlight p-4 text-sm leading-relaxed">
            {contentVisible ? (
              <p className="text-vault-navyHeading whitespace-pre-wrap">{entry.content}</p>
            ) : (
              <p className="text-vault-slateBlue">
                ••••••••••••••••••••••••••••••••
                <br />
                ••••••••••••••••••••••••••
                <br />
                Click &ldquo;Reveal&rdquo; above to view masked note content.
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-3.5">
          <VaultXOutlinedButton
            leadingIcon={Edit3}
            onClick={() => onEdit(entry.id)}
            className="min-w-[136px]"
            testId="edit-note-button"
          >
            Edit
          </VaultXOutlinedButton>
          <VaultXDangerOutlinedButton
            leadingIcon={Trash2}
            onClick={() => setShowDeleteConfirm(true)}
            className="min-w-[136px]"
            testId="delete-note-button"
          >
            Delete
          </VaultXDangerOutlinedButton>
        </div>
      </VaultXCard>

      {showDeleteConfirm && (
        <ConfirmDeleteDialog
          itemTitle={entry.title}
          onConfirm={() => {
            setShowDeleteConfirm(false);
            onDelete(entry.id);
          }}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      )}
    </div>
  );
}

export function NoteFormScreen({ existing, onSave, onCancel }) {
  const isEdit = Boolean(existing);
  const [title, setTitle] = useState(existing?.title || '');
  const [category, setCategory] = useState(existing?.category || 'Company');
  const [content, setContent] = useState(existing?.content || '');
  const [errors, setErrors] = useState({});

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!title.trim()) nextErrors.title = 'Title is required.';
    if (!content.trim()) nextErrors.content = 'Note content is required.';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    onSave({
      id: existing?.id || null,
      title: title.trim(),
      category,
      content: content.trim(),
      isFavorite: existing?.isFavorite || false,
    });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <VaultXScreenHeader
        title={isEdit ? 'Edit Important Note' : 'Add Important Note'}
        icon={FileText}
      />

      <VaultXCard className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <VaultXTextField
            label="Note Title"
            value={title}
            onChange={(val) => {
              setTitle(val);
              if (errors.title) setErrors((p) => ({ ...p, title: '' }));
            }}
            placeholder="e.g. Company Tax Reference"
            errorText={errors.title}
            testId="note-form-title-input"
          />
          <VaultXDropdownField
            label="Category"
            value={category}
            options={NOTE_CATEGORIES}
            onSelect={setCategory}
          />
          <VaultXTextField
            label="Confidential Content"
            value={content}
            onChange={(val) => {
              setContent(val);
              if (errors.content) setErrors((p) => ({ ...p, content: '' }));
            }}
            placeholder="Enter sensitive notes, checklists, or key references..."
            multiline
            rows={6}
            errorText={errors.content}
            testId="note-form-content-input"
          />
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <VaultXPrimaryButton type="submit" showArrow className="flex-1 min-w-[180px]" testId="note-form-save-button">
              {isEdit ? 'Update Note' : 'Save Note'}
            </VaultXPrimaryButton>
            <VaultXOutlinedButton onClick={onCancel}>Cancel</VaultXOutlinedButton>
          </div>
        </form>
      </VaultXCard>
    </div>
  );
}
