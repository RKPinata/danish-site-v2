import { About } from "@/components/About";
import { Contact } from "@/components/Contact";
import { Cosmos } from "@/components/Cosmos";
import { Experience } from "@/components/Experience";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Work } from "@/components/Work";
import { experience, profile } from "@/content/site";
import { buildCareer, currentJob, yearsSince } from "@/lib/cosmos/career";

/** Rebuilt daily, so "Present" and the years of experience stay true. */
export const revalidate = 86400;

export default function Home() {
  const today = new Date();
  const career = buildCareer(experience, today);
  return (
    <>
      <Cosmos career={career} />
      <Header />
      <main>
        <Hero company={currentJob(career)?.company} />
        <About years={yearsSince(profile.careerStart, today)} />
        <Experience career={career} />
        <Work />
        <Contact year={today.getUTCFullYear()} />
      </main>
    </>
  );
}
