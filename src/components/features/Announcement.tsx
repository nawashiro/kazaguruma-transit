import NoticeCard from "@/components/ui/NoticeCard";
import { appConfig } from "@/lib/config/app-config";
import RubyText from "@/lib/ruby/RubyText";

export default function Announcement() {
  const headingId = "announcement-heading";

  return (
    <NoticeCard headingId={headingId} title="運営からのお知らせ">
      <a className="link w-fit" href={appConfig.announcement.url}>
        <RubyText>{appConfig.announcement.information}
      </RubyText></a>
    </NoticeCard>
  );
}
