import { ArrowDownRight, CheckCircle2, PackagePlus, Search, ShieldCheck } from 'lucide-react';

const steps = {
  student: [
    ['Pick your gear', 'Choose an item and the dates you need, up to 14 days.', Search],
    ['Wait for approval', 'Your request holds those dates while an admin reviews it.', ShieldCheck],
    ['Collect and return', 'Return it on time. Late items are marked overdue.', CheckCircle2],
  ],
  admin: [
    ['Add equipment', 'Give each item a name and category.', PackagePlus],
    ['Review requests', 'Approve or reject pending bookings.', ShieldCheck],
    ['Close the loop', 'Mark items returned and watch for overdue ones.', CheckCircle2],
  ],
};

export default function Guide({ role }) {
  return (
    <details className="guide" open>
      <summary><ArrowDownRight size={17} /> How it works for {role}s</summary>
      <ol>
        {steps[role].map(([title, text, Icon]) => (
          <li key={title}><Icon size={20} aria-hidden="true" /><strong>{title}</strong><p>{text}</p></li>
        ))}
      </ol>
    </details>
  );
}
