import { Info } from "lucide-react";
import RubyText from "@/lib/ruby/RubyText";

export type DiscussionRole = "user" | "moderator" | "admin";

interface DiscussionRoleCardProps {
  role: DiscussionRole;
}

interface DiscussionRoleGuidanceProps {
  title: string;
  items: readonly string[];
}

export function DiscussionRoleGuidance({
  title,
  items,
}: DiscussionRoleGuidanceProps) {
  return (
    <div
      className="alert alert-soft text-base-content! role-guidance mb-8"
      role="status"
    >
      <div className="w-full min-w-0 break-words">
        <p className="flex items-start gap-2 font-semibold">
          <Info
            className="mt-0.5 h-6 w-6 shrink-0 text-info"
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">
            <RubyText>{title}</RubyText>
          </span>
        </p>
        <ul className="list-disc pl-5 mt-2 space-y-1">
          {items.map((item) => (
            <li key={item} className="break-words">
              <RubyText>{item}</RubyText>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const ROLE_GUIDANCE: Record<
  DiscussionRole,
  DiscussionRoleGuidanceProps
> = {
  user: {
    title: "あなたはユーザーです。",
    items: ["ユーザーとして、会話に参加できます。"],
  },
  moderator: {
    title: "あなたはモデレーターです。",
    items: [
      "ユーザーとして、会話に参加できます。",
      "モデレーターとして、会話の掲載申請を承認できます。",
    ],
  },
  admin: {
    title: "あなたは管理人です。",
    items: [
      "ユーザーとして、会話に参加できます。",
      "モデレーターとして、会話の掲載申請を承認できます。",
      "管理人として、モデレーターを指名できます。",
    ],
  },
};

export function DiscussionRoleCard({ role }: DiscussionRoleCardProps) {
  const guidance = ROLE_GUIDANCE[role];
  return (
    <DiscussionRoleGuidance
      title={guidance.title}
      items={guidance.items}
    />
  );
}
