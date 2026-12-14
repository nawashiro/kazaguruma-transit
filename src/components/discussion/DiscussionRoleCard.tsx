import { Info } from "lucide-react";
import RubyText from "@/lib/ruby/RubyText";

export type DiscussionRole = "user" | "moderator" | "admin";

interface DiscussionRoleCardProps {
  role: DiscussionRole;
}

export function DiscussionRoleCard({ role }: DiscussionRoleCardProps) {
  return (
    <div className="alert alert-soft text-base-content! mb-8" role="status">
      <Info className="h-6 w-6 text-info" aria-hidden="true" />
      <div>
        {role === "admin" ? (
          <>
            <p className="font-semibold"><RubyText>あなたは管理人です。</RubyText></p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <RubyText><li>ユーザーとして、会話に参加できます。</li>
              <li>モデレーターとして、会話の掲載申請を承認できます。</li>
              <li>管理人として、モデレーターを指名できます。</li>
            </RubyText></ul>
          </>
        ) : role === "moderator" ? (
          <>
            <p className="font-semibold"><RubyText>あなたはモデレーターです。</RubyText></p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <RubyText><li>ユーザーとして、会話に参加できます。</li>
              <li>モデレーターとして、会話の掲載申請を承認できます。</li>
            </RubyText></ul>
          </>
        ) : (
          <>
            <p className="font-semibold"><RubyText>あなたはユーザーです。</RubyText></p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <RubyText><li>ユーザーとして、会話に参加できます。</li>
            </RubyText></ul>
          </>
        )}
      </div>
    </div>
  );
}
