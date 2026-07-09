"use client"
import React from 'react'
import { motion } from 'framer-motion'
import { Mail, Sparkles, Search, Zap } from 'lucide-react'

export default function LandingHero({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen bg-background overflow-hidden flex flex-col items-center justify-center font-sans text-foreground">
      {/* Ambient glowing background blobs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-[128px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/20 rounded-full blur-[128px] pointer-events-none" />

      {/* Grid overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080801a_1px,transparent_1px),linear-gradient(to_bottom,#8080801a_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />

      <div className="z-10 w-full max-w-4xl px-4 flex flex-col items-center text-center">

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent border border-border text-accent-foreground text-sm mb-8 backdrop-blur-md"
        >
          <Sparkles className="w-4 h-4 text-primary" />
          <span>The next generation of email is here</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="text-6xl md:text-8xl font-extrabold tracking-tight mb-6 bg-clip-text text-transparent bg-gradient-to-br from-foreground via-foreground/80 to-muted-foreground"
        >
          DevMail.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="text-lg md:text-2xl text-muted-foreground mb-12 max-w-2xl font-light"
        >
          Chat with your inbox, instantly search via AI vector embeddings, and automate your workflow with the smartest email client for developers.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="w-full max-w-sm relative group"
        >
          {children}
          {/* Subtle glow behind button */}
          <div className="absolute -inset-1 bg-primary/30 rounded-full blur opacity-30 group-hover:opacity-60 transition duration-1000 group-hover:duration-200 pointer-events-none -z-10" />
        </motion.div>

        {/* Feature Highlights */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-24 text-left border-t border-border pt-12 w-full max-w-3xl"
        >
          <div className="flex flex-col gap-3">
            <Search className="w-6 h-6 text-primary" />
            <h3 className="font-semibold text-lg text-foreground">Semantic Search</h3>
            <p className="text-sm text-muted-foreground">Find exactly what you're looking for with local vector embeddings. No more exact keyword matches.</p>
          </div>
          <div className="flex flex-col gap-3">
            <Mail className="w-6 h-6 text-primary" />
            <h3 className="font-semibold text-lg text-foreground">Chat with Inbox</h3>
            <p className="text-sm text-muted-foreground">Ask the AI questions about your emails and get instant, context-aware answers.</p>
          </div>
          <div className="flex flex-col gap-3">
            <Zap className="w-6 h-6 text-primary" />
            <h3 className="font-semibold text-lg text-foreground">Lightning Fast</h3>
            <p className="text-sm text-muted-foreground">Built with modern tech for instant loads, keyboard shortcuts, and zero lag.</p>
          </div>
        </motion.div>

      </div>
    </div>
  )
}
