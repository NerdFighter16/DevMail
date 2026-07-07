// import Link from "next/link";

// import { LatestPost } from "@/app/_components/post";
// import { api, HydrateClient } from "@/trpc/server";
import { Button } from "@/components/ui/button"
import LinkAccountButton from "@/components/link-account-button"
import { signIn } from "@/auth"

export default async function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
      <h1 className="text-5xl font-extrabold tracking-tight sm:text-[5rem] mb-8">
        DevMail
      </h1>
      <form
        action={async () => {
          "use server"
          await signIn("google", { redirectTo: "/mail" })
        }}
      >
        <Button type="submit" size="lg" className="bg-white text-black hover:bg-gray-200">
          Sign In with Google
        </Button>
      </form>
    </div>
  )
}
