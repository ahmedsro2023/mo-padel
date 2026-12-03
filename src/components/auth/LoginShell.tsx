import Image from "next/image";
import type { ReactNode } from "react";
import { Container } from "../ui";

/** Split screen: photo on wide screens, form card always. */
export function LoginShell({ photo, title, sub, children }: { photo: string; title: string; sub: string; children: ReactNode }) {
  return (
    <main>
      <Container className="mt-4 grid gap-6 md:mt-8 md:grid-cols-2 md:items-stretch">
        <div className="relative hidden min-h-[560px] overflow-hidden rounded-[36px] md:block">
          <Image src={photo} alt="" fill priority sizes="50vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-deep/90 via-blue/30 to-transparent" />
          <div className="absolute inset-x-8 bottom-8 text-white">
            <h1 className="text-4xl font-extrabold">{title}</h1>
            <p className="mt-2 max-w-sm text-white/80">{sub}</p>
          </div>
        </div>
        <div className="glass self-center rounded-[32px] p-6 md:p-8">
          <h1 className="mb-5 text-2xl font-extrabold md:hidden">{title}</h1>
          {children}
        </div>
      </Container>
    </main>
  );
}
