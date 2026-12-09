import { Card } from "@/components/ui/card";
import { NO_CONTACT_TEXT, SAMPLE_CONTACT_LABEL, type ProgramContact } from "@/lib/programContacts";

// U51: who to reach at a program. Made-up sample contacts, plain text only (no call or email links).
export function ProgramContactCard({ contact }: { contact: ProgramContact | null }) {
  return (
    <Card as="section" aria-labelledby="program-contact" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="program-contact" className="font-heading text-lg leading-6 font-bold">
          Contact this program
        </h2>
        {contact && <p className="text-sm font-semibold text-muted-foreground">{SAMPLE_CONTACT_LABEL}</p>}
      </div>
      {contact ? (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
          <dt className="text-sm text-muted-foreground">Role</dt>
          <dd>{contact.role}</dd>
          <dt className="text-sm text-muted-foreground">Phone</dt>
          <dd className="num">{contact.phone}</dd>
          <dt className="text-sm text-muted-foreground">Email</dt>
          <dd className="[overflow-wrap:anywhere]">{contact.email}</dd>
        </dl>
      ) : (
        <p className="text-muted-foreground">{NO_CONTACT_TEXT}</p>
      )}
    </Card>
  );
}
