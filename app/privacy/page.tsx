import type { Metadata } from "next";

import { LegalPage, LegalSection } from "@/components/legal/legal-page";
import { CONTACT_URL } from "@/lib/constants";

export const metadata: Metadata = {
  title: "プライバシーポリシー | LiveList",
  description: "LiveList における利用者情報の取り扱いについて",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="プライバシーポリシー"
      lead="LiveList (以下「本サービス」) の運営者は、利用者の情報を以下のとおり取り扱います。"
      enactedOn="2026年12月7日"
    >
      <LegalSection title="1. 取得する情報">
        <p>本サービスは、次の情報を取得・保存します。</p>
        <ul>
          <li>アカウント情報: ユーザー名</li>
          <li>
            利用者が登録した記録: ライブ・イベントの名称、開催日時、会場、チケットの状況や金額、同行者の名前、精算の状況、メモなど
          </li>
          <li>
            パスキーの公開鍵などの認証情報 (指紋や顔などの生体情報は端末の外に出ないため、本サービスが取得することはありません)
          </li>
          <li>リカバリーコード、API トークン (いずれも元の値は保存せず、照合用のハッシュ値のみ保存します)</li>
          <li>ログイン状態を維持するための Cookie</li>
          <li>
            不正アクセス対策のためのアクセス記録: 新規登録・ログインしたときや、ログイン・リカバリーコードの照合に失敗したときなどの、アクセス元の IP アドレスと日時
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="2. 利用目的">
        <p>取得した情報は、本サービスの提供・運営と、不正利用の防止のためにのみ利用します。広告の配信や、利用状況の分析には利用しません。</p>
      </LegalSection>

      <LegalSection title="3. 第三者への提供と保存場所">
        <p>法令に基づく場合を除き、取得した情報を利用者の同意なく第三者に提供することはありません。</p>
        <p>
          本サービスのデータは、ホスティング事業者である Railway Corporation (米国) が提供するサーバー上に保存されます。
        </p>
        <p>
          不正アクセスの疑いがあるときは、運営者が気付けるように、その IP アドレスなどの情報をチャットサービス Discord (Discord Inc.、米国) 経由で運営者に通知することがあります。新規登録があったときや、リカバリーコードが使われたときも、同じ方法でユーザー名などを運営者に通知します。
        </p>
      </LegalSection>

      <LegalSection title="4. 他の人の情報を記録するときのお願い">
        <p>
          同行者の名前やメモには、ほかの人に関する情報が含まれることがあります。記録はご自身の管理に必要な範囲にとどめ、ニックネームを使うなど、本人に配慮した書き方をお願いします。
        </p>
      </LegalSection>

      <LegalSection title="5. 外部サービスとの連携">
        <p>
          カレンダー購読用の URL や、AI アシスタント向けの API トークンは、利用者ご自身が発行し、外部のサービスに登録するものです。登録先のサービス (カレンダーアプリや AI サービスなど) に渡った情報は、各サービスの規約やプライバシーポリシーに従って取り扱われます。
        </p>
        <p>
          これらの URL やトークンを知っている人は、あなたの記録を参照できます。取り扱いには十分ご注意ください。不要になった場合や漏れた可能性がある場合は、「設定」画面から再発行・削除できます。
        </p>
      </LegalSection>

      <LegalSection title="6. Cookie の利用">
        <p>本サービスは、ログイン状態の維持と認証処理のためだけに Cookie を利用します。アクセス解析や広告のための Cookie は利用していません。</p>
      </LegalSection>

      <LegalSection title="7. 情報の訂正・削除">
        <p>登録した記録は、利用者ご自身でいつでも編集・削除できます。</p>
        <p>
          退会は「設定」画面の「アカウントを削除」から行えます。アカウントを削除すると、イベントの記録、パスキー、リカバリーコード、API トークンなど、アカウントに紐づくデータはすべて削除されます。
        </p>
        <p>
          そのほかのご要望やお問い合わせは、
          <a href={CONTACT_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            お問い合わせ窓口 (X)
          </a>{" "}
          までご連絡ください。
        </p>
      </LegalSection>

      <LegalSection title="8. 改定">
        <p>本ポリシーは、必要に応じて改定することがあります。改定した場合は、このページでお知らせします。</p>
      </LegalSection>
    </LegalPage>
  );
}
