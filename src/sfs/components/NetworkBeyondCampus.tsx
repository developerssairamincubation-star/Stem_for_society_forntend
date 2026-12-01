import { ArrowSquareOut } from '@phosphor-icons/react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { useRef } from 'react'
import { links } from '../config'
import { networkHighlights } from '../data/content'
import { Button } from './ui/Button'
import { Reveal } from './ui/Reveal'

export function NetworkBeyondCampus() {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const imageY = useTransform(scrollYProgress, [0, 1], ['-4%', '4%'])

  return (
    <section id="network" aria-labelledby="network-title" className="section bg-white">
      <div className="container-x">
        {/* NBC brand teal. Text is dark on purpose: white on this teal is only about 2.5:1, too faint to read. */}
        <div ref={ref} className="grid grid-cols-1 overflow-hidden rounded-panel bg-[#3ab4a6] lg:min-h-[32rem] lg:grid-cols-[1.05fr_1fr]">
          {/* Copy */}
          <div className="panel-pad flex min-w-0 flex-col justify-center">
            <Reveal>
              <div className="mb-6 inline-flex rounded-card bg-white px-4 py-3 shadow-sm">
                <img
                  src="/images/partners/nbc.jpg"
                  alt="Networking Beyond Campus"
                  width={640}
                  height={141}
                  loading="lazy"
                  className="h-9 w-auto sm:h-11"
                />
              </div>
            </Reveal>
            <Reveal delay={0.04}>
              <h2 id="network-title" className="t-title !text-[#06302b]">
                Your Network. Your Next Opportunity.
              </h2>
            </Reveal>
            <Reveal delay={0.08}>
              <p className="t-lead mt-4 max-w-lg !text-[#0b3b36]">
                Networking Beyond Campus brings students together with mentors, peers, and industry leaders in curated rooms
                and unfiltered conversations that catalyze careers.
              </p>
            </Reveal>

            <ul className="mt-8 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {networkHighlights.map(({ icon: Icon, label }, i) => (
                <Reveal as="li" key={label} delay={0.12 + i * 0.04} className="t-label flex items-center gap-3 text-[#06302b]">
                  <Icon size={22} className="shrink-0 text-[#06302b]" aria-hidden="true" />
                  {label}
                </Reveal>
              ))}
            </ul>

            <Reveal delay={0.3} className="mt-10">
              <Button href={links.network} variant="inverse" className="!text-[#06302b] hover:!bg-[#e3f5f2]">
                Explore Network Beyond Campus
                <ArrowSquareOut size={18} aria-hidden="true" />
                <span className="sr-only">(opens a separate website)</span>
              </Button>
            </Reveal>
          </div>

          {/* Photo */}
          <motion.div
            className="relative min-h-72 overflow-hidden lg:min-h-0"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: '0px 0px -10% 0px' }}
            transition={{ duration: 0.8 }}
          >
            <motion.img
              src="/images/network-nbc.jpg"
              alt="A group of Networking Beyond Campus members standing together in an outdoor cafe garden"
              loading="lazy"
              width={1600}
              height={776}
              style={{ y: imageY }}
              className="absolute inset-x-0 -top-[5%] h-[110%] w-full object-cover object-[50%_35%]"
            />
          </motion.div>
        </div>
      </div>
    </section>
  )
}
