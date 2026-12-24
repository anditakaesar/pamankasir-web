export default function MenuLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden bg-canvas">
      {children}
    </div>
  );
}
