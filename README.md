![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

## Compatibility

| Platform      | Status        |
|---------------|---------------|
| ![Windows](https://img.shields.io/badge/Windows-Supported-brightgreen) | ✅ Works on Windows 10+ |
| ![Linux](https://img.shields.io/badge/linux-Supported-brightgreen)     | ✅ Works on Ubuntu |
| ![macOS](https://img.shields.io/badge/macOS-Supported-brightgreen)     | ✅ Works on MacOS Sequoia 15.0|
| ![Other](https://img.shields.io/badge/Other-Unsupported-red)           | ❌ Unsupported |


# Projekti 4

# ShowStopper - Educational Journey Gamification Platform

![ShowStopper Banner](./static/Home.png)

ShowStopper transforms your educational journey into an engaging RPG-like experience. Track your progress, visualize your curriculum, and level up your skills while completing your studies.

## ✨ Features

### 📅 Calendar 
![Calendar](./static/Calendar.png)
- Add Event 
- See your added deadlines
- See your exams!

### 🎮 Character Progression System
![Character System](./static/Character.png)
- Level up as you complete courses
- Unlock achievements and titles
- Track your skill trees and specializations
- Visualize your educational progress

### 🗺️ Interactive Curriculum Visualization
![Curriculum Visualizer](./static/Courses.png)
- Dynamic course prerequisite mapping
- Visual semester planning
- Course difficulty indicators
- Interactive course details

### 🤖 AI Course Assistant
![AI Assistant](./static/AIAssistant.png)
- Get instant answers about courses
- Personalized learning path recommendations
- Course prerequisite clarification
- Study strategy suggestions

### 💬 Course Forums
![Forums](./static/Forums.png)
- Anonymous course discussions
- Share study tips and resources
- Connect with fellow students
- Topic-based organization

📝 Not yet implemented fully! 

### 📊 Progress Tracking
![Progress Tracking](https://via.placeholder.com/800x400?text=Progress+Tracking)
- Automatic ECTS tracking
- Visual progress indicators
- Achievement system
- Performance analytics

## 🚀 Getting Started

### Prerequisites

- Node.js 20.x or higher
- Docker and Docker Compose
- PostgreSQL 13 or higher
- Python 3.12 or higher

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/showstopper.git
cd showstopper
```
2. Use the setup script
```bash
sh setup.sh
```
and it will do everything for you! 🚀🚀🚀

The application will be available at `http://localhost:80`

## 🏗️ Architecture

### Tech Stack
- **Frontend**: React + TypeScript + Vite
- **Styling**: Tailwind CSS
- **State Management**: Zustand
- **Backend**: FastAPI + PostgreSQL
- **AI Integration**: Ollama
- **Containerization**: Docker

### System Architecture
![Architecture Diagram](./static/Blank_diagram.png)

## 📝 API Documentation

API documentation is available at \`http://localhost:8000/docs\` when running the development server.

## 🧪 Testing

Run the test suite:
```bash
npm run test
```

## 🚀 Deployment

1. Build the production image:
```bash
docker compose -f docker-compose.prod.yml build
```

2. Deploy the stack:
```bash
docker compose -f docker-compose.prod.yml up -d
```

## 📦 Project Structure

```
showstopper/
├── src/
│   ├── components/     # React components
│   ├── pages/         # Page components
│   ├── store/         # Zustand store
│   ├── services/      # API services
│   ├── hooks/         # Custom hooks
│   ├── types/         # TypeScript types
│   └── API/           # FastAPI backend
├── public/            # Static assets
└── docker/           # Docker configuration
```

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature\`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'\`)
4. Push to the branch (`git push origin feature/AmazingFeature\`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 👥 Team

- [Arttu-Jussi Kilponen](https://github.com/username) - 
- [Alexi Tikkala](https://github.com/username) -
- [Niko Kulkula](https://github.com/username) - 
- [Niilo Räikkönen](https://github.com/username) - 
- [Pentti Karppinen](https://github.com/username) - 

## 🙏 Acknowledgments

- All contributors who have helped shape this project

---

<p align="center">Made with ❤️</p>

## Run docs

```bash
cd docs
mkdocs serve 
# connect to http://127.0.0.1:8000/
```
