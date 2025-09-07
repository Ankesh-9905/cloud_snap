import { UploadForm } from "@/components/upload-form"

export default function UploadPage() {
  return (
    <main>
      <section className="mx-auto max-w-5xl px-4 py-10 text-center">
        <h1 className="text-pretty text-3xl font-semibold leading-tight text-white md:text-4xl">
          <span className="bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text text-transparent">
            Upload Your Images
          </span>
        </h1>
        <p className="mt-2 text-sm text-gray-400">Drag and drop your images or click to browse. Max 5MB per file.</p>

        <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-white/10 bg-[#0b0f19] p-6 shadow">
          {/* The UploadForm is assumed to render a dropzone; we just provide a styled container */}
          <UploadForm />
        </div>
      </section>
    </main>
  )
}
