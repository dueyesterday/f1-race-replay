import { BrowserRouter, Routes, Route } from 'react-router-dom'
import SessionSelectPage from './pages/SessionSelectPage'
import ReplayPage from './pages/ReplayPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<SessionSelectPage />} />
        <Route path="/replay/:sessionId" element={<ReplayPage />} />
      </Routes>
    </BrowserRouter>
  )
}
