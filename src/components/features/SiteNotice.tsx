
import RubyText from "@/lib/ruby/RubyText";export default function SiteNotice() {
  return (
    <div data-testid="site-notice" className="text-base">
      <RubyText><p>※このサービスは非公式のもので、千代田区とは関係ありません。表示内容について区や事業者への直接の問合せは行わないでください。</p>
      <p>※予定は変動し、実際の運行情報とは異なる場合があります。</p>
      <p>※本アプリケーションが利用する公共交通データは、<a href="https://www.odpt.org/" target="_blank" rel="noopener noreferrer" className="link">公共交通オープンデータセンター</a>において提供されるものです。</p>
      <p>※本アプリケーションに関するお問い合わせは、<a href="mailto:qmwrbiyfk@mozmail.com" className="link">こちら</a>にお願いします。</p>
    </RubyText></div>
  );
}
