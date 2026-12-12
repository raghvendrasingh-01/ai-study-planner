import { HashRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import StudyPlanner from "./pages/StudyPlanner";

const App = () => {
  return (
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<StudyPlanner />} />
          <Route path="*" element={<StudyPlanner />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  );
};

export default App;
