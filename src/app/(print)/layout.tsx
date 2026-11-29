export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-[100dvh] bg-[#edebe5] print:bg-white">{children}</div>;
}
