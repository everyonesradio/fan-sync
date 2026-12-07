// ** React/Next.js Imports
import Link from "next/link";
import React from "react";

// ** Third-Party Imports
import { motion } from "motion/react";

// ** Custom Components, Hooks, Utils, etc.
import { fromLicense, LicenseCard } from "@/components/license";
import { formatLicenseNumber } from "@/lib/slug";
import type { License } from "@/types/api";

/** Explore grid. Flat cards: dozens of live 3D cards would cost more than they add. */
export const LicenseGrid = ({
  items,
  showArtist = true,
}: {
  items: License[];
  showArtist?: boolean;
}) => (
  <ul className='grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4'>
    {items.map((l, i) => (
      <motion.li
        key={l.id}
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.35, delay: (i % 4) * 0.04 }}
      >
        <Link href={`/license/${l.id}`} className='group block'>
          <div className='transition-transform duration-300 ease-settle group-hover:-translate-y-1 group-hover:-rotate-1'>
            <LicenseCard data={fromLicense(l)} flat />
          </div>
          <p className='mt-3 truncate text-sm font-semibold'>@{l.username}</p>
          <p className='type-label truncate text-ash'>
            {showArtist && l.artist ? `${l.artist.name} · ` : ""}
            {formatLicenseNumber(l.number)} · {l.city}
          </p>
        </Link>
      </motion.li>
    ))}
  </ul>
);
