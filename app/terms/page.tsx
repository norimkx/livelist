import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, LegalSection } from "@/components/legal/legal-page";
import { PRIVACY_PATH } from "@/lib/public-paths";

export const metadata: Metadata = {
  title: "利用規約 | LiveList",
  description: "LiveList の利用規約",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="利用規約"
      lead="この利用規約 (以下「本規約」) は、LiveList (以下「本サービス」) の利用条件を定めるものです。本サービスを利用した時点で、本規約に同意したものとみなします。"
      enactedOn="2026年12月7日"
    >
      <LegalSection title="1. 利用登録">
        <p>
          本サービスには、どなたでも登録できます。ただし、利用者の増加に伴うサーバー費用などの運営上の都合により、新規登録を招待制に切り替えたり、受付を停止したりすることがあります。
        </p>
      </LegalSection>

      <LegalSection title="2. アカウントの管理">
        <p>
          パスキーを登録した端末、リカバリーコード、カレンダー購読用の URL、API トークンは、利用者ご自身の責任で管理してください。これらの管理不足によって生じた損害について、運営者は責任を負いません。
        </p>
      </LegalSection>

      <LegalSection title="3. 禁止事項">
        <p>本サービスの利用にあたり、次の行為を禁止します。</p>
        <ul>
          <li>法令や公序良俗に反する行為</li>
          <li>他の利用者のアカウントへの不正アクセスや、他人へのなりすまし</li>
          <li>本サービスのサーバーやネットワークに過度な負荷をかける行為</li>
          <li>本サービスの運営を妨げる行為</li>
          <li>その他、運営者が不適切と判断する行為</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. 利用の制限・アカウントの削除">
        <p>利用者が本規約に違反した場合、運営者は事前の通知なく、そのアカウントの利用を停止したり、削除したりすることがあります。</p>
      </LegalSection>

      <LegalSection title="5. 免責事項">
        <p>
          本サービスは個人が運営しており、内容の正確性や継続的な提供を保証するものではありません。障害やデータの消失などによって利用者に生じた損害について、運営者は、故意または重大な過失がある場合を除き、責任を負いません。
        </p>
        <p>大切な記録は、必要に応じてご自身でも控えておくことをおすすめします。</p>
      </LegalSection>

      <LegalSection title="6. サービスの変更・終了">
        <p>運営者は、利用者への事前の通知なく、本サービスの内容を変更したり、提供を停止・終了したりすることがあります。</p>
      </LegalSection>

      <LegalSection title="7. 個人情報の取り扱い">
        <p>
          利用者の情報は、
          <Link href={PRIVACY_PATH} className="underline underline-offset-2">
            プライバシーポリシー
          </Link>
          に従って取り扱います。
        </p>
      </LegalSection>

      <LegalSection title="8. 規約の変更・準拠法">
        <p>運営者は、必要に応じて本規約を変更することがあります。変更後の規約は、このページに掲載した時点から効力を生じます。</p>
        <p>本規約は日本法に準拠して解釈されます。</p>
      </LegalSection>
    </LegalPage>
  );
}
