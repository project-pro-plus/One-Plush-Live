import type { Metadata } from "next";
import { Suspense } from "react";
import { DeletionForm, EmailChangeForm, ProfileForm } from "@/components/account/account-forms";
import { requireCustomerPage } from "@/lib/auth/guards";
import { connectDb } from "@/lib/db/connect";
import { User } from "@/models/User";

export const metadata: Metadata = { title: "Profile", robots: { index: false } };

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="text-sm text-taupe-strong">Loading your details…</p>}>
      <Profile />
    </Suspense>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-8">
      <h2 className="font-serif text-2xl font-light">{title}</h2>
      <div className="mt-5 max-w-xl">{children}</div>
    </section>
  );
}

async function Profile() {
  const s = await requireCustomerPage("/account/profile");
  await connectDb();
  const u = await User.findById(s.user.id)
    .select("firstName lastName email phone marketingOptIn deletionRequestedAt")
    .lean();
  if (!u) return null;
  return (
    <div className="space-y-10">
      <h1 className="display text-4xl">Profile</h1>
      <Section title="Your details">
        <ProfileForm
          initial={{
            firstName: u.firstName,
            lastName: u.lastName,
            phone: u.phone ?? "",
            marketingOptIn: !!u.marketingOptIn,
          }}
        />
      </Section>
      <Section title="Email address">
        <EmailChangeForm current={u.email} />
      </Section>
      <Section title="Delete my account">
        <DeletionForm requested={!!u.deletionRequestedAt} />
      </Section>
    </div>
  );
}
