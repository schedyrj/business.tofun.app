import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-[64px] font-bold tracking-tight text-strong">404</p>
      <Link href="/" className="inline-flex h-11 items-center rounded-[10px] bg-primary px-5 text-[14px] font-semibold text-white">
        ToFun Business
      </Link>
    </div>
  );
}
