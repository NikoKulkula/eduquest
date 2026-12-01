import React, { useState } from 'react';
import { Event, EventType } from './types';
import { useCalendar } from './CalendarContext';
import { Calendar, FileText, Tag } from 'lucide-react';
import { fromDateKey, toDateKey } from './utils/dateUtils';
import { EVENT_TYPE_LABELS } from './utils/eventUtils';
import { useT } from '../../i18n';
import { apiErrorText } from '../../i18n/apiErrors';

interface EventFormProps {
  onClose: () => void;
  initialDate?: Date;
  /** Editing an existing entry instead of adding one */
  event?: Event;
}

const EventForm: React.FC<EventFormProps> = ({ onClose, initialDate, event }) => {
  const { addEvent, editEvent } = useCalendar();
  const { t } = useT();
  const [formData, setFormData] = useState<Partial<Event>>(event ? { ...event } : {
    date: initialDate || new Date(),
    type: 'other'
  });

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim() || !formData.date) return;

    setSaving(true);
    setSaveError(null);
    try {
      const fields = {
        name: formData.name.trim(),
        date: formData.date,
        description: formData.description,
        type: formData.type ?? 'other',
      };
      if (event) {
        await editEvent(event.id, { ...event, ...fields });
      } else {
        await addEvent(fields);
      }
      onClose();
    } catch (err) {
      // Keep the form open with the user's input so nothing is lost
      setSaveError(apiErrorText(err, 'calendar.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="label">
          {t('calendar.form.title')}
        </label>
        <div className="relative">
          <input
            type="text"
            value={formData.name || ''}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="input"
            maxLength={200}
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label">
            {t('calendar.form.date')}
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="date"
              value={formData.date ? toDateKey(formData.date) : ''}
              onChange={(e) => e.target.value && setFormData({ ...formData, date: fromDateKey(e.target.value) })}
              className="input pl-10"
              required
            />
          </div>
        </div>

        <div>
          <label className="label">
            {t('calendar.form.type')}
          </label>
          <div className="relative">
            <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as EventType })}
              className="input pl-10"
            >
              {Object.entries(EVENT_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{t(label)}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div>
        <label className="label">
          {t('calendar.form.description')}
        </label>
        <div className="relative">
          <FileText className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <textarea
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="input pl-10"
            rows={3}
            maxLength={5000}
          />
        </div>
      </div>

      {saveError && (
        <p className="alert-error">{saveError}</p>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="btn btn-secondary"
        >
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="btn btn-primary"
        >
          {saving ? t('common.saving') : event ? t('common.save') : t('calendar.addEvent')}
        </button>
      </div>
    </form>
  );
};

export default EventForm;