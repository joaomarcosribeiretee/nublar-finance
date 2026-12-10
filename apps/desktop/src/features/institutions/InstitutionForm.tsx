import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/Button";
import { Field, TextInput } from "@/components/Field";
import { FormFooter } from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { ColorPicker } from "@/components/ColorPicker";
import { errorMessage } from "@/lib/api";
import { useDeleteInstitution, useUpdateInstitution, type Institution } from "@/lib/queries";

export function InstitutionForm({ institution, onDone }: { institution: Institution; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const update = useUpdateInstitution();
  const remove = useDeleteInstitution();
  const [name, setName] = useState(institution.name);
  const [color, setColor] = useState(institution.color);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await update.mutateAsync({ id: institution.id, name: name.trim(), color });
      toast(t("institutions.form.updated"));
      onDone();
    } catch (reason: unknown) {
      setError(errorMessage(reason));
    }
  }

  async function destroy() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      await remove.mutateAsync(institution.id);
      toast(t("institutions.form.removed"));
      onDone();
    } catch (reason: unknown) {
      setConfirmDelete(false);
      setError(errorMessage(reason));
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-5">
      <Field label={t("institutions.form.name")}>
        <TextInput autoFocus value={name} maxLength={80} onChange={setName} required />
      </Field>
      <Field label={t("institutions.form.color")}>
        <ColorPicker value={color} onChange={setColor} />
      </Field>
      <FormFooter error={error}>
        <Button
          variant={confirmDelete ? "dangerSolid" : "danger"}
          onClick={() => void destroy()}
          onBlur={() => setConfirmDelete(false)}
          disabled={remove.isPending}
        >
          {confirmDelete ? t("common.actions.confirmDelete") : t("common.actions.delete")}
        </Button>
        <div className="flex-1" />
        <Button variant="ghost" onClick={onDone}>
          {t("common.actions.cancel")}
        </Button>
        <Button variant="primary" type="submit" disabled={update.isPending}>
          {update.isPending ? t("common.save.saving") : t("common.actions.save")}
        </Button>
      </FormFooter>
    </form>
  );
}
