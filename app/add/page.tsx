'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import AddActivityForm from '@/components/AddActivityForm';

export default function AddPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-30 bg-white border-b border-gray-100">
        <div className="max-w-xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link href="/" className="text-gray-400 hover:text-gray-600">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-base font-semibold text-gray-900">Add a rec</h1>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 py-6">
        <AddActivityForm />
      </main>
    </div>
  );
}
