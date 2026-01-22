import React, { useState, useEffect, useMemo } from 'react';
import Game from './components/Game';
import { GameState, Difficulty, LevelData } from './types';
import { DIFFICULTY_CONFIG } from './constants';
import { generateLevel } from './services/gemini';
import { audioService } from './services/audio';
import { Play, RotateCcw, Volume2, Star, Sparkles, Check, X, ArrowUp } from 'lucide-react';

export default function App() {
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [difficulty, setDifficulty] = useState<Difficulty>(Difficulty.BEGINNER);
  const [levelData, setLevelData] = useState<LevelData | null>(null);
  const [loading, setLoading] = useState(false);
  
  // New State for Word Building
  const [collectedLetters, setCollectedLetters] = useState<string[]>([]);
  const [isMakingWord, setIsMakingWord] = useState(false);
  const [guessSlots, setGuessSlots] = useState<(string | null)[]>([]);

  const startGame = async (diff: Difficulty) => {
    setDifficulty(diff);
    setGameState(GameState.LOADING_LEVEL);
    setLoading(true);
    setCollectedLetters([]);
    setIsMakingWord(false);
    
    // Resume audio context on user interaction
    audioService.resume();

    const data = await generateLevel(diff);
    if (data) {
        setLevelData(data);
        setGuessSlots(Array(data.missingWord.length).fill(null));
        setGameState(GameState.PLAYING);
    } else {
        alert("Oops! Could not load the magic words. Try checking your internet!");
        setGameState(GameState.MENU);
    }
    setLoading(false);
  };

  const handleNextLevel = () => {
      startGame(difficulty);
  };

  const handleCollectLetter = (letter: string) => {
      setCollectedLetters(prev => [...prev, letter]);
  };

  const toggleMakeWord = () => {
      setIsMakingWord(prev => !prev);
      audioService.playClick();
  };

  const handleGuessSlotClick = (index: number) => {
      if (guessSlots[index] !== null) {
          audioService.playClick();
          const newSlots = [...guessSlots];
          newSlots[index] = null;
          setGuessSlots(newSlots);
      }
  };

  const handleBankLetterClick = (letter: string, index: number) => {
      // Find first empty slot
      const emptyIndex = guessSlots.findIndex(slot => slot === null);
      if (emptyIndex !== -1) {
          audioService.playClick();
          const newSlots = [...guessSlots];
          newSlots[emptyIndex] = letter;
          setGuessSlots(newSlots);
      }
  };

  const checkWord = () => {
      if (!levelData) return;
      const currentWord = guessSlots.join('');
      if (currentWord === levelData.missingWord) {
          audioService.playSuccess();
          setGameState(GameState.LEVEL_COMPLETE);
          setIsMakingWord(false);
      } else {
          // Wrong
          audioService.playPop(150); // Error sound
          // Shake effect could go here
          // Reset slots? Or just let them try again.
          // Let's reset slots to be helpful
          setGuessSlots(Array(levelData.missingWord.length).fill(null));
      }
  };

  // Derive available bank letters (collected - used)
  const availableBankLetters = useMemo(() => {
      const counts: Record<string, number> = {};
      collectedLetters.forEach(l => counts[l] = (counts[l] || 0) + 1);
      
      // Subtract used
      guessSlots.forEach(l => {
          if (l && counts[l] > 0) counts[l]--;
      });

      // Flatten back to array for display
      const available: string[] = [];
      Object.keys(counts).forEach(char => {
          for(let i=0; i<counts[char]; i++) available.push(char);
      });
      return available.sort();
  }, [collectedLetters, guessSlots]);


  const renderContent = () => {
    if (gameState === GameState.MENU) {
      return (
        <div className="flex flex-col items-center justify-center h-full p-6 text-center space-y-8 animate-fade-in">
          <div className="space-y-2">
            <h1 className="text-5xl md:text-6xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-cyan-400 drop-shadow-lg">
              WordFlow
            </h1>
            <p className="text-slate-400 text-lg">ASMR Reading Adventure</p>
          </div>
          
          <div className="grid gap-4 w-full max-w-md">
            {(Object.keys(DIFFICULTY_CONFIG) as Difficulty[]).map((diff) => (
              <button
                key={diff}
                onClick={() => startGame(diff)}
                className="group relative overflow-hidden rounded-2xl bg-slate-800 p-6 transition-all hover:scale-105 hover:bg-slate-700 active:scale-95 border border-slate-700 hover:border-cyan-500/50"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="relative z-10 text-left">
                    <h3 className="text-xl font-bold text-slate-100 flex items-center gap-2">
                        {DIFFICULTY_CONFIG[diff].label}
                        <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                    </h3>
                    <p className="text-sm text-slate-400 mt-1">{DIFFICULTY_CONFIG[diff].description}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (loading || gameState === GameState.LOADING_LEVEL) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                <Sparkles className="w-12 h-12 text-cyan-400 animate-spin" />
                <p className="text-xl font-display text-slate-200 animate-pulse">Creating Magic...</p>
            </div>
        );
    }

    if (gameState === GameState.LEVEL_COMPLETE) {
        return (
             <div className="flex flex-col items-center justify-center h-full text-center space-y-6 p-8 animate-bounce-in z-50">
                <div className="w-full max-w-sm rounded-xl overflow-hidden shadow-2xl border-4 border-yellow-400 transform rotate-1">
                    {levelData?.imageData && <img src={levelData.imageData} alt="Success" className="w-full h-48 object-cover" />}
                </div>
                <div>
                    <h2 className="text-4xl font-display font-bold text-yellow-400 mb-2">Amazing!</h2>
                    <p className="text-2xl text-white">
                        {levelData?.sentence.replace('___', levelData.missingWord)}
                    </p>
                </div>
                <button 
                    onClick={handleNextLevel}
                    className="px-8 py-4 bg-gradient-to-r from-green-400 to-emerald-600 rounded-full text-white font-bold text-xl shadow-lg shadow-emerald-500/30 hover:scale-110 transition-transform flex items-center gap-2"
                >
                    <Play className="fill-current" /> Next Word
                </button>
             </div>
        );
    }

    // In Game UI Overlay
    return (
      <div className="relative w-full h-full flex flex-col">
        {/* Header HUD */}
        <div className="absolute top-0 left-0 w-full p-2 z-10 flex flex-col items-center pointer-events-none">
            {/* Visual Context - Compacted */}
            <div className="w-full max-w-md flex items-center gap-3 bg-slate-900/90 backdrop-blur-md p-2 px-4 rounded-full border border-slate-700/50 shadow-xl mb-1">
                {levelData?.imageData && (
                    <img 
                        src={levelData.imageData} 
                        alt="Context" 
                        className="w-10 h-10 rounded-full object-cover border border-slate-600"
                    />
                )}
                <div className="flex-1 text-center md:text-left truncate">
                     <p className="text-slate-200 text-sm md:text-base font-medium leading-tight truncate">
                        {levelData?.sentence.split('___')[0]}
                        <span className="text-cyan-400 font-bold bg-cyan-950/50 px-1 rounded border border-cyan-500/30 mx-1">
                            {isMakingWord ? '???' : '___'}
                        </span>
                        {levelData?.sentence.split('___')[1]}
                     </p>
                </div>
            </div>
        </div>

        {/* Game Canvas Wrapper */}
        <div className="flex-1 w-full h-full">
            {levelData && (
                <Game 
                    levelData={levelData}
                    gameState={gameState}
                    isPaused={isMakingWord}
                    onLevelComplete={() => setGameState(GameState.LEVEL_COMPLETE)}
                    onGameOver={() => setGameState(GameState.GAME_OVER)}
                    onCollectLetter={handleCollectLetter}
                />
            )}
        </div>

        {/* Bottom HUD: Letter Bank & Make Word Button */}
        <div className="absolute bottom-0 left-0 w-full p-4 z-20 pointer-events-none flex items-end justify-between">
            {/* Bank Preview */}
            <div className="flex flex-col gap-1 pointer-events-auto max-w-[65%]">
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider ml-1 shadow-sm">Letter Bank</div>
                <div className="flex flex-wrap gap-1">
                    {collectedLetters.slice(-8).map((l, i) => (
                         <div key={i} className="w-8 h-8 rounded-lg bg-slate-800/90 border border-slate-600 flex items-center justify-center text-slate-200 font-bold text-sm shadow-sm animate-pop-in backdrop-blur-sm">
                             {l}
                         </div>
                    ))}
                    {collectedLetters.length > 8 && (
                        <div className="w-8 h-8 rounded-lg bg-slate-800/80 flex items-center justify-center text-slate-500 text-xs">
                           +{collectedLetters.length - 8}
                        </div>
                    )}
                </div>
            </div>

            {/* Make Word FAB */}
            <button
                onClick={toggleMakeWord}
                className="pointer-events-auto h-14 bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold rounded-2xl shadow-lg shadow-purple-500/30 active:scale-95 hover:scale-105 transition-all px-4 flex items-center gap-2"
            >
                <div className="flex flex-col items-start">
                    <span className="text-[10px] uppercase opacity-80">Solve</span>
                    <span className="text-base leading-none">Make Word</span>
                </div>
                <ArrowUp className="w-5 h-5 animate-bounce" />
            </button>
        </div>

        {/* Make Word / Solver Overlay */}
        {isMakingWord && (
            <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-xl z-30 flex flex-col items-center justify-center p-6 animate-fade-in overflow-y-auto">
                 <button 
                    onClick={toggleMakeWord}
                    className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white bg-slate-800/50 rounded-full"
                 >
                    <X className="w-6 h-6" />
                 </button>

                 <div className="w-full max-w-md space-y-6 flex flex-col items-center">
                     
                     {/* Image Context for Kids */}
                     {levelData?.imageData && (
                        <div className="relative group">
                            <div className="absolute -inset-1 bg-gradient-to-r from-cyan-400 to-purple-500 rounded-2xl blur opacity-25 group-hover:opacity-75 transition duration-1000 group-hover:duration-200"></div>
                            <img 
                                src={levelData.imageData} 
                                alt="Word Clue" 
                                className="relative w-40 h-40 md:w-56 md:h-56 rounded-xl object-cover shadow-2xl border-4 border-slate-900"
                            />
                        </div>
                     )}

                     <div className="text-center space-y-2">
                         <h2 className="text-2xl font-display font-bold text-white">Build the Word!</h2>
                         <p className="text-slate-300 text-lg font-medium bg-slate-900/50 px-4 py-2 rounded-lg border border-slate-800">
                            {levelData?.sentence}
                         </p>
                     </div>

                     {/* Drop Slots */}
                     <div className="flex justify-center gap-2">
                         {guessSlots.map((char, i) => (
                             <button
                                key={i}
                                onClick={() => handleGuessSlotClick(i)}
                                className={`w-14 h-16 rounded-xl flex items-center justify-center text-3xl font-bold border-2 transition-all shadow-xl ${
                                    char 
                                    ? 'bg-cyan-500 border-cyan-400 text-white scale-100' 
                                    : 'bg-slate-800 border-slate-700 text-slate-600 scale-95 border-dashed'
                                }`}
                             >
                                 {char}
                             </button>
                         ))}
                     </div>

                     {/* Available Bank */}
                     <div className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800 w-full">
                         <p className="text-xs text-slate-500 mb-3 font-bold uppercase tracking-wider text-center">Your Collected Letters</p>
                         <div className="flex flex-wrap justify-center gap-2 min-h-[60px]">
                             {availableBankLetters.length === 0 ? (
                                 <p className="text-slate-600 text-sm py-2 italic">Tap "Get More Letters" to find more!</p>
                             ) : (
                                 availableBankLetters.map((char, i) => (
                                     <button
                                        key={i}
                                        onClick={() => handleBankLetterClick(char, i)}
                                        className="w-12 h-12 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700 hover:border-slate-500 text-white font-bold text-xl shadow-md transition-all active:scale-95"
                                     >
                                         {char}
                                     </button>
                                 ))
                             )}
                         </div>
                     </div>

                     {/* Actions */}
                     <div className="flex gap-3 justify-center w-full">
                         <button 
                             onClick={toggleMakeWord}
                             className="flex-1 py-3 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition-colors text-sm md:text-base border border-slate-700"
                         >
                             Get More Letters
                         </button>
                         <button 
                             onClick={checkWord}
                             disabled={guessSlots.includes(null)}
                             className={`flex-1 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all text-sm md:text-base ${
                                 guessSlots.includes(null)
                                 ? 'bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-800'
                                 : 'bg-green-500 text-white shadow-lg shadow-green-500/30 hover:scale-105 hover:bg-green-400'
                             }`}
                         >
                             Check Word <Check className="w-5 h-5" />
                         </button>
                     </div>
                 </div>
            </div>
        )}

        {/* Back Button (Main) */}
        {!isMakingWord && (
            <button 
                onClick={() => setGameState(GameState.MENU)}
                className="absolute top-4 left-4 p-2 rounded-full bg-slate-800/50 text-slate-400 hover:text-white hover:bg-slate-700 backdrop-blur z-20"
            >
                <RotateCcw className="w-5 h-5" />
            </button>
        )}
      </div>
    );
  };

  return (
    <div className="w-full h-screen bg-slate-950 flex justify-center overflow-hidden">
        <div className="w-full max-w-2xl h-full relative shadow-2xl bg-[#0f172a]">
             {/* Background Ambience */}
             <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-900/20 rounded-full blur-[100px] animate-pulse" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-cyan-900/20 rounded-full blur-[100px] animate-pulse delay-1000" />
             </div>

             {renderContent()}
        </div>
    </div>
  );
}