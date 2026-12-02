import Link from "next/link";

export default function NotFound() {
  return (
    <main className="glass mt-6 rounded-[22px] p-8 text-center">
      <h1 className="text-2xl font-extrabold">اللينك ده مش شغال</h1>
      <p className="mt-2 text-sm text-muted">يمكن البطولة اتمسحت أو اللينك فيه غلطة. اسأل المنظم يبعتهولك تاني.</p>
      <Link href="/" className="btn btn-ink mt-5">شوف كل البطولات</Link>
    </main>
  );
}
