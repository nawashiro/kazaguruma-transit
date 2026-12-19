import { getLicensePagePayload } from "@/lib/license/licensePayload";
import { createPageMetadata } from "@/lib/site/site-metadata";
import PageHeader from "@/components/layouts/PageHeader";
import RubyText from "@/lib/ruby/RubyText";

export const metadata = createPageMetadata({
  path: "/license",
  title: "ライセンス - 風ぐるま",
});

export default async function LicensePage() {
  const payload = await getLicensePagePayload();

  return (
    <div className="pb-8">
      <PageHeader title="ライセンス" />

      <div className="space-y-4">
        <section className="card bg-base-100 shadow-md">
          <div className="card-body p-4 sm:p-6">
            <h2 className="card-title inline gap-0"><RubyText>本ソフトウェア</RubyText></h2>
            <div>
              <RubyText><table className="table w-full table-fixed text-base" aria-label="本ソフトウェア">
                <colgroup>
                  <col className="w-[38%] sm:w-[28%]" />
                  <col />
                </colgroup>
                <tbody>
                  <tr>
                    <th scope="row" className="whitespace-normal">名前</th>
                    <td className="break-all whitespace-normal">{payload.software.name}</td>
                  </tr>
                  <tr>
                    <th scope="row" className="whitespace-normal">バージョン</th>
                    <td className="break-all whitespace-normal">{payload.software.version}</td>
                  </tr>
                  <tr>
                    <th scope="row" className="whitespace-normal">ライセンス</th>
                    <td className="whitespace-normal"><span className="badge badge-primary badge-md h-auto max-w-full break-all py-1 text-center whitespace-normal">{payload.software.license}</span></td>
                  </tr>
                  <tr>
                    <th scope="row" className="whitespace-normal">権利者</th>
                    <td className="break-all whitespace-normal">{payload.software.author}</td>
                  </tr>
                  {payload.software.repository && (
                    <tr>
                      <th scope="row" className="whitespace-normal">リポジトリ</th>
                      <td className="whitespace-normal"><a href={payload.software.repository} className="link break-all">{payload.software.repository}</a></td>
                    </tr>
                  )}

                  {payload.software.funding && payload.software.funding.length > 0 && (
                    <tr>
                      <th scope="row" className="whitespace-normal">ご支援はこちらから</th>
                      <td className="whitespace-normal">
                        <ul>
                          {payload.software.funding.map((url) => (
                            <li key={url}><a href={url} className="link break-all">{url}</a></li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table></RubyText>
            </div>
          </div>
        </section>

        <section className="card bg-base-100 shadow-md">
          <div className="card-body p-4 sm:p-6">
            <h2 className="card-title inline gap-0"><RubyText>使用オープンデータ</RubyText></h2>
            <div>
              <RubyText><table className="table w-full table-fixed text-base" aria-label="使用オープンデータ">
                <colgroup>
                  <col className="w-[62%] sm:w-[70%]" />
                  <col />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col" className="text-base-content whitespace-normal">データ</th>
                    <th scope="col" className="text-base-content whitespace-normal">ライセンス</th>
                  </tr>
                </thead>
                <tbody>
                  {payload.openData.map((entry) => (
                    <tr key={entry.id}>
                      <th scope="row" className="break-words whitespace-normal"><a href={entry.sourceUrl} className="link">{entry.name}</a></th>
                      <td className="whitespace-normal"><a href={entry.licenseUrl} className="badge badge-primary badge-md h-auto max-w-full break-words py-1 text-center whitespace-normal"><span>{entry.licenseName}</span></a></td>
                    </tr>
                  ))}
                </tbody>
              </table></RubyText>
            </div>
          </div>
        </section>

        <section className="card bg-base-100 shadow-md">
          <div className="card-body p-4 sm:p-6">
            <h2 className="card-title inline gap-0"><RubyText>導入パッケージ</RubyText></h2>
            <div>
              <RubyText><table className="table w-full table-fixed text-base" aria-label="導入パッケージ">
                <colgroup>
                  <col className="w-[50%] sm:w-[54%]" />
                  <col className="w-[22%] sm:w-[23%]" />
                  <col />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col" className="text-base-content whitespace-normal">パッケージ</th>
                    <th scope="col" className="text-base-content whitespace-normal">バージョン</th>
                    <th scope="col" className="text-base-content whitespace-normal">ライセンス</th>
                  </tr>
                </thead>
                <tbody>
                  {payload.dependencies.map((entry) => (
                    <tr key={`${entry.packageName}@${entry.version}`}>
                      <th scope="row" className="break-all whitespace-normal">{entry.packageName}</th>
                      <td className="break-all whitespace-normal">{entry.version}</td>
                      <td className="whitespace-normal"><span className="badge badge-primary badge-md h-auto max-w-full break-all py-1 text-center whitespace-normal">{entry.license || "UNKNOWN"}</span></td>
                    </tr>
                  ))}
                  {payload.dependencies.length === 0 && (
                    <tr>
                      <td colSpan={3} className="text-base-content whitespace-normal">依存ライセンス情報は未生成です。</td>
                    </tr>
                  )}
                </tbody>
              </table></RubyText>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
