import fs from "fs";
import path from "path";
import Link from "next/link";

type PageRecord = {
  url: string; // "/kredit-1500000-na-5-let-pod-12"
  kind?: "BASE" | "PARAM" | "SMART_PARAM";
  product?: "credit" | "mortgage" | "deposit" | "bond";
  params?: {
    amount?: number; // 1500000
    termMonths?: number; // 60
    ratePercent?: number; // 12
  };
  seo?: {
    title?: string;
    description?: string;
    h1?: string;
  };
  related?: string[]; // urls
};

function readPages(): PageRecord[] {
  // In Next dev/runtime, process.cwd() is apps/web
  // Resolve repository root: apps/web -> repo root
  const repoRoot = path.join(process.cwd(), "..", "..");
  const p = path.join(repoRoot, "data", "pages.json");
  if (!fs.existsSync(p)) return [];
  return JSON.parse(fs.readFileSync(p, "utf-8"));
}

function findBySlug(pages: PageRecord[], slug: string): PageRecord | null {
  const url = "/" + slug;
  return pages.find((x) => x.url === url) ?? null;
}

// --- Finance math (MVP) ---
function annuityPayment(amount: number, ratePercent: number, termMonths: number): number {
  const r = ratePercent / 100 / 12;
  const n = termMonths;
  if (r === 0) return amount / n;
  const pow = Math.pow(1 + r, n);
  return (amount * (r * pow)) / (pow - 1);
}

function formatRub(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " ₽";
}

function toYears(termMonths?: number): string {
  if (!termMonths) return "";
  if (termMonths % 12 === 0) return `${termMonths / 12} лет`;
  return `${termMonths} мес.`;
}

export async function generateStaticParams() {
  const pages = readPages();
  return pages
    .filter((p) => p.url.startsWith("/"))
    .map((p) => ({ slug: p.url.replace(/^\//, "") }));
}

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const pages = readPages();
  const page = findBySlug(pages, params.slug);
  if (!page) return { title: "Страница не найдена" };

  return {
    title: page.seo?.title ?? page.seo?.h1 ?? "Калькулятор",
    description: page.seo?.description ?? "Онлайн расчёт",
  };
}

export default function SlugPage({ params }: { params: { slug: string } }) {
  const pages = readPages();
  const page = findBySlug(pages, params.slug);

  if (!page) {
    return (
      <div style={{ padding: 24 }}>
        <h1>Страница не найдена</h1>
        <p>Этот URL отсутствует в pages.json.</p>
        <p>
          <Link href="/">На главную</Link>
        </p>
      </div>
    );
  }

  // MVP: кредитные PARAM страницы
  const amount = page.params?.amount ?? 1500000;
  const termMonths = page.params?.termMonths ?? 60;
  const ratePercent = page.params?.ratePercent ?? 12;

  const payment = annuityPayment(amount, ratePercent, termMonths);
  const total = payment * termMonths;
  const overpayment = total - amount;

  const h1 = page.seo?.h1 ?? page.seo?.title ?? "Финансовый калькулятор";

  return (
    <div style={{ padding: 24, maxWidth: 980, margin: "0 auto", fontFamily: "system-ui, Arial" }}>
      <h1 style={{ fontSize: 30, marginBottom: 10 }}>{h1}</h1>

      <p style={{ opacity: 0.8, marginBottom: 18 }}>
        Быстрый расчёт. В этом MVP параметры берутся из pages.json (позже добавим инпуты).
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16 }}>
          <h2 style={{ fontSize: 18, marginTop: 0 }}>Параметры</h2>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>
              Сумма: <b>{formatRub(amount)}</b>
            </li>
            <li>
              Срок: <b>{toYears(termMonths)}</b>
            </li>
            <li>
              Ставка: <b>{ratePercent}%</b>
            </li>
          </ul>
        </div>

        <div style={{ border: "1px solid #ddd", borderRadius: 12, padding: 16 }}>
          <h2 style={{ fontSize: 18, marginTop: 0 }}>Результат</h2>
          <div style={{ display: "grid", gap: 8 }}>
            <div>
              Ежемесячный платёж: <b>{formatRub(payment)}</b>
            </div>
            <div>
              Переплата: <b>{formatRub(overpayment)}</b>
            </div>
            <div>
              Общая сумма выплат: <b>{formatRub(total)}</b>
            </div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 18, border: "1px solid #eee", borderRadius: 12, padding: 16 }}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>FAQ (MVP)</h2>
        <p>
          <b>Как считается платёж?</b> Аннуитетная формула с ежемесячной ставкой r = (ставка/12).
        </p>
        <p>
          <b>Почему цифры “примерные”?</b> В реальной версии добавим округления по правилам банков и график платежей.
        </p>
      </div>

      {page.related?.length ? (
        <div style={{ marginTop: 18 }}>
          <h2 style={{ fontSize: 18 }}>Похожие расчёты</h2>
          <ul>
            {page.related.map((u) => (
              <li key={u}>
                <Link href={u}>{u}</Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
