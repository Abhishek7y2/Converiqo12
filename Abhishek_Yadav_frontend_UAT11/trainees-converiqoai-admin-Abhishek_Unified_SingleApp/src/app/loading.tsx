export default function Loading() {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#F3F3F3] dark:bg-[#08111F]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-3 border-[#137BFF] border-t-transparent" />
        <span className="text-xs font-semibold text-[#6B6B6B] dark:text-[#A0AEBD]">Loading Converiqo...</span>
      </div>
    </div>
  );
}

