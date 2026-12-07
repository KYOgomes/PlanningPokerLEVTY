import { initials, type Member } from "@/lib/types";

export function Avatar({
  member,
  size = 32,
  online,
}: {
  member: Pick<Member, "nickname" | "full_name" | "color"> & { avatar_url?: string | null };
  size?: number;
  online?: boolean;
}) {
  return (
    <span className="relative inline-flex shrink-0">
      {member.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL pequena, não precisa do otimizador
        <img
          src={member.avatar_url}
          alt={member.full_name}
          title={member.full_name}
          width={size}
          height={size}
          className="rounded-full object-cover select-none"
          style={{ width: size, height: size, boxShadow: `0 0 0 2px ${member.color}` }}
          draggable={false}
        />
      ) : (
        <span
          className="inline-flex items-center justify-center rounded-full font-bold text-navy-950 select-none"
          style={{ width: size, height: size, background: member.color, fontSize: size * 0.42 }}
          title={member.full_name}
        >
          {initials(member)}
        </span>
      )}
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
