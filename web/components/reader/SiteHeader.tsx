'use client'

import { useState } from 'react'
import { Masthead } from './Masthead'
import { SideMenu } from './SideMenu'
import { SearchModal } from './SearchModal'

interface TopicItem {
  slug: string
  name: string
  count: number
}

interface SiteHeaderProps {
  topics: TopicItem[]
}

export function SiteHeader({ topics }: SiteHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    <>
      {/* The full-screen splash overlay was retired: it occluded the LCP
          element for ~900ms on load. The wordmark lives in the masthead. */}
      <Masthead
        onMenu={() => setMenuOpen(true)}
        onSearch={() => setSearchOpen(true)}
      />
      <SideMenu topics={topics} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}
