'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface Project {
  id: number
  name: string
  description: string
  created_at: string
}

export default function Dashboard() {
  const router = useRouter()
  const [projects, setProjects] = useState<Project[]>([])
  const [user, setUser] = useState<any>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('token')
    const userData = localStorage.getItem('user')
    if (!token) { router.push('/'); return }
    setUser(JSON.parse(userData || '{}'))
    fetchProjects(token)
  }, [])

  async function fetchProjects(token: string) {
    const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/projects`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    const data = await res.json()
    setProjects(data.projects || [])
  }

  async function createProject(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const token = localStorage.getItem('token')!

    const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ name, description })
    })

    if (res.ok) {
      setName('')
      setDescription('')
      fetchProjects(token)
    }
    setLoading(false)
  }

  async function deleteProject(id: number) {
    const token = localStorage.getItem('token')!
    await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/projects/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    })
    fetchProjects(token)
  }

  function logout() {
    localStorage.clear()
    router.push('/')
  }

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      <nav className="border-b border-gray-800 px-6 py-4 flex justify-between items-center">
        <h1 className="text-lg font-bold text-blue-400">Meu SaaS</h1>
        <div className="flex items-center gap-4">
          <span className="text-gray-400 text-sm">Olá, {user?.name}</span>
          <button onClick={logout} className="text-sm text-gray-400 hover:text-white transition-colors">
            Sair
          </button>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto p-6 space-y-8">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
          <h2 className="text-lg font-semibold mb-4">Novo projeto</h2>
          <form onSubmit={createProject} className="flex gap-3">
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Nome do projeto"
              required
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
            />
            <input
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Descrição (opcional)"
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-5 py-2 rounded-lg font-medium transition-colors"
            >
              {loading ? '...' : 'Criar'}
            </button>
          </form>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-4">Seus projetos ({projects.length})</h2>
          {projects.length === 0 ? (
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-12 text-center text-gray-500">
              Nenhum projeto ainda. Crie o primeiro acima!
            </div>
          ) : (
            <div className="grid gap-3">
              {projects.map(p => (
                <div key={p.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex justify-between items-center">
                  <div>
                    <p className="font-medium">{p.name}</p>
                    {p.description && <p className="text-gray-400 text-sm mt-0.5">{p.description}</p>}
                    <p className="text-gray-600 text-xs mt-1">{new Date(p.created_at).toLocaleDateString('pt-BR')}</p>
                  </div>
                  <button
                    onClick={() => deleteProject(p.id)}
                    className="text-gray-600 hover:text-red-400 transition-colors text-sm px-3 py-1 rounded-lg hover:bg-red-900/20"
                  >
                    Remover
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
