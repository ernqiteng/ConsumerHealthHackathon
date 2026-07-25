import AttentionCard from "@/components/AttentionCard";
import PatientHeader from "@/components/PatientHeader";
import PacingStrip from "@/components/PacingStrip";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f7f5f0] px-5 py-8 text-[#17211f] sm:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <PatientHeader />
        <PacingStrip />
        <AttentionCard />

        <section className="rounded-3xl border border-[#e4e1da] bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-[#26756b]">
            Confirmation trail
          </p>
          <h2 className="mt-1 text-xl font-semibold">
            Nothing to confirm yet
          </h2>
          <p className="mt-2 text-[#66706d]">
            Kuno only acts when there&apos;s something worth doing.
          </p>
        </section>
      </div>
    </main>
  );
}