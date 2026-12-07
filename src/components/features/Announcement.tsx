import NoticeCard from "@/components/ui/NoticeCard";
import { appConfig } from "@/lib/config/app-config";

export default function Announcement() {
  const headingId = "announcement-heading";

  return (
    <NoticeCard headingId={headingId} title="運営からのお知らせ">
      <a className="link w-fit ruby-text" href={appConfig.announcement.url}>
        {appConfig.announcement.information}
      </a>
    </NoticeCard>
  );
}
