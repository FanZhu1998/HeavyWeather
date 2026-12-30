# Heavy Weather

**[Play it now in your browser](https://fan-zhu.com/HeavyWeather/)**, on a phone or a computer. Nothing to install.

A 3D brawler about giant robots and giant monsters. Pick one of three machines, get flown in on steel cables under six heavy helicopters, and fight a kaiju through a city that breaks apart around you. Everything is enormous, so everything moves with weight.

![Stevedore, a yellow giant robot, lighting the rocket in her elbow while a kaiju leans over her on a rainy night downtown](docs/hero.jpg)

<p>
  <img src="docs/yard.jpg" width="24%" alt="The yard, where you pick a machine and a storm">
  <img src="docs/arrival.jpg" width="24%" alt="Halcyon carried to the fight on cables under six helicopters">
  <img src="docs/stevedore.jpg" width="24%" alt="Stevedore behind her shield in the rain, with her work lamp lit">
  <img src="docs/victory.jpg" width="24%" alt="Halcyon with her fist raised after a win">
</p>

## Controls

| | Phone | Keyboard and mouse | Gamepad |
|---|---|---|---|
| Walk | Left thumb | W A S D | Left stick |
| Strike (hold for the big right hand) | Strike | J or left click | X or right trigger |
| Guard | Guard | K or right click | Left bumper or left trigger |
| Surge, a burst of thrusters | Surge | Space | A |
| Rocket punch, plasma cannon, chain sword | White rings | 1, 2, 3 | D-pad left, up, right |
| The machine's own two weapons | Gold rings | E and Q | Y and d-pad down |
| Throw a staggered kaiju | Throw | F | B |
| Air strike | Air strike | R | Back, or press a stick |
| Pause | Top of the screen | P or Esc | Start |

## What's in it

- **Three machines.** Halcyon calls down lightning, Bessemer has a hook on a cable and a reactor she can vent, and Stevedore throws cargo and swings a wrecking ball. Each has her own over-the-shoulder throw and her own victory move.
- **Three kaiju, three storms.** Agnes is already tearing up downtown, Bertrand claws its way out of the ground, and Cordelia crawls ashore from the bay.
- **A rocket punch.** The back of the elbow opens into a rocket engine that drives the blow.
- **A city that breaks.** Buildings, streets and cars come apart, moved by a real physics engine.
- **Surfaces that hold up close.** Scaled hide, folds, cracked plate and horn on the kaiju; paint, primer and bare steel on the machines, all physically based.
- **Slow motion** for the big moves and the final blow, and an air strike flown by F-35s.
- **A cinematic look.** Rain, wet streets that mirror the neon, light shafts, layered explosions and a color grade for each storm.

![Bessemer, a gray giant robot, bent low with the kaiju Cordelia across her back, halfway through an over-the-shoulder throw by the harbor](docs/throw.jpg)

## Run it yourself

```sh
git clone https://github.com/FanZhu1998/HeavyWeather.git
cd HeavyWeather
python3 -m http.server 8000
```

Then open <http://localhost:8000>. To play on a phone, put it on the same Wi-Fi and use your computer's address instead of `localhost`.

Opening `index.html` straight from the folder won't work, because browsers block the game's own files there. You need a browser with WebGL 2, which any recent one has. The fonts load from the web; everything else is in this repo.

## How it's built

Plain JavaScript modules with no build step: edit a file in `js/` and reload.

| Folder | What's in it |
|---|---|
| `js/` | The game: fighting, movement, the city, effects, sound and picture |
| `machines/` | The robots and kaiju: packed 3D models with their surface pictures |
| `sfx/` | Roars, blows and city sounds |
| `lib/` | [three.js](https://threejs.org) and [Jolt Physics](https://github.com/jrouwe/JoltPhysics), both MIT, with their licenses |

The explosions, terrain and destruction were built after studying [Effekseer](https://github.com/effekseer/Effekseer), [Terrain3D](https://github.com/TokisanGames/Terrain3D) and [godot_voxel](https://github.com/Zylann/godot_voxel). None of their code is included.
