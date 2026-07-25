import PatientHeader from "@/components/PatientHeader";
import PacingStrip from "@/components/PacingStrip";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f7f5f0] px-5 py-8 text-[#17211f] sm:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <PatientHeader />

        <PacingStrip />

        <section className="rounded-3xl border border-[#c8dfd9] bg-[#eaf5f1] p-6 shadow-sm">
          <p className="text-sm font-medium text-[#26756b]">Kuno noticed</p>
          <h2 className="mt-1 text-2xl font-semibold">
            A few evening doses were missed
          </h2>
          <p className="mt-3 max-w-2xl leading-7 text-[#3d5751]">
            No judgment—Kuno can help work out what got in the way and, if you
            want, take care of the practical next step.
          </p>
          <button className="mt-5 rounded-xl bg-[#17685f] px-5 py-3 font-medium text-white transition hover:bg-[#10554e]">
            Start check-in
          </button>
        </section>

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