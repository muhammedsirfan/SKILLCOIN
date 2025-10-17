import React, { useState, useEffect } from 'react';
import { Award, Coins, BookOpen, Trophy, Target, CheckCircle, Clock, Zap } from 'lucide-react';

const SkillCoinDashboard = () => {
  const [balance, setBalance] = useState(1250);
  const [badges, setBadges] = useState([
    { id: 1, name: 'JavaScript Master', skill: 'JavaScript', level: 'Advanced', date: '2024-10-15', tokens: 500, verified: true, txHash: '0x7a9f...3d2e' },
    { id: 2, name: 'Blockchain Basics', skill: 'Blockchain', level: 'Intermediate', date: '2024-09-20', tokens: 300, verified: true, txHash: '0x4b2c...8f1a' },
    { id: 3, name: 'Smart Contracts', skill: 'Solidity', level: 'Intermediate', date: '2024-08-10', tokens: 450, verified: true, txHash: '0x9e5d...6c4b' }
  ]);
  
  const [courses, setCourses] = useState([
    { id: 1, name: 'Advanced Rust Programming', progress: 75, institution: 'Tech Institute', nextMilestone: 'Complete Module 8', tokens: 600 },
    { id: 2, name: 'Web3 Development', progress: 45, institution: 'Blockchain Academy', nextMilestone: 'Deploy DApp', tokens: 800 },
    { id: 3, name: 'Cloud Architecture', progress: 90, institution: 'Cloud University', nextMilestone: 'Final Project', tokens: 500 }
  ]);

  const [miningChallenges, setMiningChallenges] = useState([
    { id: 1, title: 'Validate Blockchain Quiz', difficulty: 'Medium', reward: 50, timeLeft: '2h 15m' },
    { id: 2, title: 'Code Review Challenge', difficulty: 'Hard', reward: 100, timeLeft: '4h 30m' },
    { id: 3, title: 'Algorithm Puzzle', difficulty: 'Easy', reward: 25, timeLeft: '1h 45m' }
  ]);

  const [recentActivity, setRecentActivity] = useState([
    { type: 'badge', text: 'Earned JavaScript Master badge', time: '2 days ago', tokens: 500 },
    { type: 'mining', text: 'Validated block #45231', time: '3 days ago', tokens: 75 },
    { type: 'course', text: 'Completed Module 7 in Rust Programming', time: '5 days ago', tokens: 100 }
  ]);

  const [activeTab, setActiveTab] = useState('overview');

  const getDifficultyColor = (difficulty) => {
    switch(difficulty) {
      case 'Easy': return 'text-green-600 bg-green-100';
      case 'Medium': return 'text-yellow-600 bg-yellow-100';
      case 'Hard': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getLevelColor = (level) => {
    switch(level) {
      case 'Beginner': return 'bg-blue-500';
      case 'Intermediate': return 'bg-purple-500';
      case 'Advanced': return 'bg-orange-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-2 rounded-xl">
                <Coins className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">SkillCoin</h1>
                <p className="text-sm text-gray-500">Gamified Learning Platform</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-6">
              <div className="text-right">
                <p className="text-sm text-gray-500">Your Balance</p>
                <div className="flex items-center space-x-2">
                  <Coins className="w-5 h-5 text-yellow-500" />
                  <span className="text-2xl font-bold text-gray-900">{balance}</span>
                  <span className="text-sm text-gray-500">SKC</span>
                </div>
              </div>
              <div className="w-12 h-12 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full flex items-center justify-center text-white font-bold">
                JD
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="max-w-7xl mx-auto px-4 mt-6">
        <div className="flex space-x-1 bg-white rounded-lg p-1 shadow-sm">
          {['overview', 'badges', 'courses', 'mining'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 px-4 rounded-md font-medium transition-all ${
                activeTab === tab
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Stats Cards */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">Total Badges</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">{badges.length}</p>
                </div>
                <Award className="w-12 h-12 text-indigo-500" />
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">Active Courses</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">{courses.length}</p>
                </div>
                <BookOpen className="w-12 h-12 text-purple-500" />
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">Tokens Earned</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">{balance}</p>
                </div>
                <Trophy className="w-12 h-12 text-yellow-500" />
              </div>
            </div>

            {/* Active Courses */}
            <div className="md:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-gray-200">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Active Courses</h2>
              <div className="space-y-4">
                {courses.map(course => (
                  <div key={course.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-semibold text-gray-900">{course.name}</h3>
                        <p className="text-sm text-gray-500">{course.institution}</p>
                      </div>
                      <div className="flex items-center space-x-1 text-yellow-600">
                        <Coins className="w-4 h-4" />
                        <span className="font-semibold">{course.tokens}</span>
                      </div>
                    </div>
                    <div className="mb-2">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-600">Progress</span>
                        <span className="font-semibold text-gray-900">{course.progress}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-gradient-to-r from-indigo-600 to-purple-600 h-2 rounded-full transition-all"
                          style={{ width: `${course.progress}%` }}
                        ></div>
                      </div>
                    </div>
                    <div className="flex items-center text-sm text-gray-600">
                      <Target className="w-4 h-4 mr-1" />
                      Next: {course.nextMilestone}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Recent Activity</h2>
              <div className="space-y-3">
                {recentActivity.map((activity, idx) => (
                  <div key={idx} className="flex items-start space-x-3 pb-3 border-b border-gray-100 last:border-0">
                    <div className={`p-2 rounded-lg ${
                      activity.type === 'badge' ? 'bg-indigo-100' :
                      activity.type === 'mining' ? 'bg-purple-100' : 'bg-blue-100'
                    }`}>
                      {activity.type === 'badge' && <Award className="w-4 h-4 text-indigo-600" />}
                      {activity.type === 'mining' && <Zap className="w-4 h-4 text-purple-600" />}
                      {activity.type === 'course' && <BookOpen className="w-4 h-4 text-blue-600" />}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-gray-900">{activity.text}</p>
                      <div className="flex items-center justify-between mt-1">
                        <p className="text-xs text-gray-500">{activity.time}</p>
                        <span className="text-xs font-semibold text-yellow-600">+{activity.tokens} SKC</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Badges Tab */}
        {activeTab === 'badges' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {badges.map(badge => (
              <div key={badge.id} className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-3 rounded-xl ${getLevelColor(badge.level)} bg-opacity-10`}>
                    <Award className={`w-8 h-8 ${getLevelColor(badge.level).replace('bg-', 'text-')}`} />
                  </div>
                  {badge.verified && (
                    <CheckCircle className="w-6 h-6 text-green-500" />
                  )}
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-1">{badge.name}</h3>
                <p className="text-sm text-gray-600 mb-3">{badge.skill} • {badge.level}</p>
                <div className="border-t border-gray-200 pt-3 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Earned</span>
                    <span className="text-gray-900 font-medium">{badge.date}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Reward</span>
                    <span className="text-yellow-600 font-semibold">{badge.tokens} SKC</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Tx Hash</span>
                    <span className="text-indigo-600 font-mono text-xs">{badge.txHash}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Courses Tab */}
        {activeTab === 'courses' && (
          <div className="space-y-6">
            {courses.map(course => (
              <div key={course.id} className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">{course.name}</h3>
                    <p className="text-gray-600 mt-1">{course.institution}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Potential Reward</p>
                    <div className="flex items-center space-x-1 text-yellow-600">
                      <Coins className="w-5 h-5" />
                      <span className="text-xl font-bold">{course.tokens}</span>
                    </div>
                  </div>
                </div>
                
                <div className="mb-4">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-600 font-medium">Course Progress</span>
                    <span className="font-bold text-gray-900">{course.progress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-3">
                    <div 
                      className="bg-gradient-to-r from-indigo-600 to-purple-600 h-3 rounded-full transition-all"
                      style={{ width: `${course.progress}%` }}
                    ></div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-gray-600">
                    <Target className="w-5 h-5" />
                    <span className="text-sm">Next Milestone: {course.nextMilestone}</span>
                  </div>
                  <button className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg font-medium hover:shadow-lg transition-shadow">
                    Continue Learning
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Mining Tab */}
        {activeTab === 'mining' && (
          <div>
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Gamified Block Validation</h2>
              <p className="text-gray-600">Complete skill-based challenges to validate blocks and earn bonus SkillCoins!</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {miningChallenges.map(challenge => (
                <div key={challenge.id} className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
                  <div className="flex items-start justify-between mb-4">
                    <Zap className="w-8 h-8 text-purple-500" />
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getDifficultyColor(challenge.difficulty)}`}>
                      {challenge.difficulty}
                    </span>
                  </div>
                  
                  <h3 className="text-lg font-bold text-gray-900 mb-2">{challenge.title}</h3>
                  
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Reward</span>
                      <div className="flex items-center space-x-1 text-yellow-600 font-bold">
                        <Coins className="w-4 h-4" />
                        <span>{challenge.reward} SKC</span>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Time Left</span>
                      <div className="flex items-center space-x-1 text-gray-900">
                        <Clock className="w-4 h-4" />
                        <span className="font-medium">{challenge.timeLeft}</span>
                      </div>
                    </div>
                  </div>

                  <button className="w-full mt-4 px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-medium hover:shadow-lg transition-shadow">
                    Start Challenge
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SkillCoinDashboard;