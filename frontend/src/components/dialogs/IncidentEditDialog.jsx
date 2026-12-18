import { useLayoutEffect, useRef, useState } from "react";
import { createIncidentForm } from "../../runtime/incidents/entry.js";
import { incidentEditView } from "../../runtime/incidents/details.js";
import IncidentForm from "../incidents/IncidentForm.jsx";

function closeEditor() {
  incidentEditView.publish(null);
}

export default function IncidentEditDialog({ incident }) {
  const dialog = useRef(null);
  const [form] = useState(() => createIncidentForm(incident));
  const [saving, setSaving] = useState(false);

  useLayoutEffect(() => {
    const element = dialog.current;
    form.initForm();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    return () => {
      element.close();
      document.body.style.overflow = overflow;
    };
  }, [form]);

  async function save() {
    setSaving(true);
    try {
      if (await form.saveIncident()) closeEditor();
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={form.fieldId("entryTitle")}
      className="m-auto w-[96vw] max-w-5xl max-h-[92dvh] rounded-xl shadow-xl backdrop:bg-slate-900/50"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) closeEditor();
      }}
    >
      <fieldset disabled={saving} className="min-w-0">
        <IncidentForm form={form} onSave={save} onCancel={closeEditor} saving={saving} />
      </fieldset>
    </dialog>
  );
}

