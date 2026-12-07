import { initials, type Member } from "@/lib/types";

export function Avatar({
  member,
  size = 32,
  online,
}: {
  member: Pick<Member, "nickname" | "full_name" | "color">;
  size?: number;
  online?: boolean;
}) {
  return (
    <span className="relative inline-flex shrink-0">
      <span
        className="inline-flex items-center justify-center rounded-full font-bold text-navy-950 select-none"
        style={{ width: size, height: size, background: member.color, fontSize: size * 0.42 }}
        title={member.full_name}
      >
        {initials(member)}
      </span>
      {online !== undefined && (
        <span
          className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-navy-900 ${
            online ? "bg-emerald-400" : "bg-slate-600"
          }`}
        />
      )}
    </span>
  );
}
