import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import Login from './pages/admin/Login'
import Dashboard from './pages/admin/Dashboard'
import RoadshowCreate from './pages/admin/RoadshowCreate'
import RoadshowManage from './pages/admin/RoadshowManage'
import SlotAssignment from './pages/admin/SlotAssignment'
import InvestorSignUp from './pages/investor/SignUp'
import InvestorSlotSelection from './pages/investor/SlotSelection'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/admin" replace />} />
        <Route path="/admin" element={<Login />} />
        <Route path="/admin/dashboard" element={<Dashboard />} />
        <Route path="/admin/roadshow/new" element={<RoadshowCreate />} />
        <Route path="/admin/roadshow/:id" element={<RoadshowManage />} />
        <Route path="/admin/roadshow/:id/assign" element={<SlotAssignment />} />
        <Route path="/investor/:token" element={<InvestorSignUp />} />
        <Route path="/investor/:token/slots" element={<InvestorSlotSelection />} />
      </Routes>
    </AuthProvider>
  )
}
