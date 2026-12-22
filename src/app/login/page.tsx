import { Suspense } from "react";
import AuthRoutePage from "@/components/auth/AuthRoutePage";
import { createNoIndexMetadata } from "@/lib/site/site-metadata";
import RubyText from "@/lib/ruby/RubyText";

export const metadata = createNoIndexMetadata("ログイン | 風ぐるま");

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div role="status" aria-live="polite" className="py-8">
          <p><RubyText>ログインページを読み込み中...</RubyText></p>
        </div>
      }
    >
      <AuthRoutePage mode="login" />
    </Suspense>
  );
}
