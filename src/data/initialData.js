// Initial Data & Seed Knowledge for GymTrack
// Includes high-res visual depictions, YouTube tutorial embeds, and biomechanical form cues for every exercise.

export const EXERCISE_LIBRARY = [
  // =================== CHEST ===================
  {
    id: 'bench_press',
    name: 'Barbell Bench Press',
    muscle: 'Chest',
    secondary: ['Triceps', 'Front Delts'],
    equipment: 'Barbell',
    type: 'strength',
    videoUrl: 'https://www.youtube-nocookie.com/embed/rT7DgCr-3pg',
    thumbnailUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Lie flat on the bench with eyes directly under the racked bar. Plant feet firmly into the floor.',
      'Grip the bar slightly wider than shoulder-width. Retract your scapulae (pinch shoulder blades together).',
      'Unrack the bar and lower it with control to your mid-chest while tucking elbows at ~75 degrees.',
      'Press upward forcefully by driving through the floor and engaging your pectorals until elbows lockout.'
    ],
    formTips: [
      'Keep shoulder blades pinned to the bench throughout the entire set.',
      'Maintain a slight natural arch in lower back without lifting hips off the bench.',
      'Never bounce the barbell off your sternum.'
    ],
    commonMistakes: ['Flaring elbows out to 90 degrees (stresses rotator cuff)', 'Lifting butt off bench'],
    breathing: 'Inhale deeply as you lower the bar; exhale powerfully on the pressing drive.'
  },
  {
    id: 'incline_db_press',
    name: 'Incline Dumbbell Press',
    muscle: 'Chest',
    secondary: ['Front Delts', 'Triceps'],
    equipment: 'Dumbbell',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/8iPEnn-ltC8',
    thumbnailUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Set an adjustable bench to a 30° to 45° angle. Sit with dumbbells resting upright on your knees.',
      'Kick the dumbbells back to shoulder height as you lie back, keeping chest proud.',
      'Press the dumbbells up and slightly inward in an arc until arms are extended overhead.',
      'Lower under control until dumbbells reach upper chest level, feeling a deep pec stretch.'
    ],
    formTips: [
      'Angle bench at 30 degrees for maximum clavicular upper chest activation.',
      'Tuck elbows slightly rather than flaring wide.'
    ],
    commonMistakes: ['Setting bench angle too steep (>45° becomes shoulder press)', 'Banging weights together at top'],
    breathing: 'Inhale on the negative; exhale through the pressing movement.'
  },
  {
    id: 'cable_crossover',
    name: 'Cable Chest Flyes',
    muscle: 'Chest',
    secondary: ['Front Delts'],
    equipment: 'Cable',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/taI4XduLpTk',
    thumbnailUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Set cable pulleys at chest height. Step forward into a staggered stance with a slight forward torso lean.',
      'With elbows slightly bent, sweep arms forward and inward in a hugging motion.',
      'Squeeze chest muscles hard for 1 full second at peak contraction.',
      'Slowly reverse the motion back to full horizontal stretch.'
    ],
    formTips: ['Keep elbows locked in a fixed soft bend; avoid turning this into a press.'],
    commonMistakes: ['Using excessive momentum or swaying torso'],
    breathing: 'Exhale as you bring hands together; inhale as arms open wide.'
  },
  {
    id: 'dips_chest',
    name: 'Chest Dips',
    muscle: 'Chest',
    secondary: ['Triceps', 'Front Delts'],
    equipment: 'Bodyweight',
    type: 'strength',
    videoUrl: 'https://www.youtube-nocookie.com/embed/2z8JmcrW-As',
    thumbnailUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Support yourself on parallel bars with arms straight and shoulders depressed.',
      'Lean your torso forward at roughly 30 degrees and flare elbows slightly outward.',
      'Lower yourself until upper arms are parallel to the floor (approx 90 degree elbow bend).',
      'Push through your palms to return to starting position while maintaining forward lean.'
    ],
    formTips: ['A forward torso lean emphasizes lower chest; upright posture shifts focus to triceps.'],
    commonMistakes: ['Shrugging shoulders up toward ears', 'Going too deep with poor mobility'],
    breathing: 'Inhale on descent; exhale pushing up.'
  },
  {
    id: 'pushups',
    name: 'Push-ups',
    muscle: 'Chest',
    secondary: ['Core', 'Triceps'],
    equipment: 'Bodyweight',
    type: 'endurance',
    videoUrl: 'https://www.youtube-nocookie.com/embed/IODxDxX7oi4',
    thumbnailUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Assume high plank position with hands slightly wider than shoulder-width.',
      'Engage glutes and core so body forms a straight line from head to heels.',
      'Lower chest until 1-2 inches above floor, keeping elbows at a 45-degree angle.',
      'Press the floor away to return to top plank.'
    ],
    formTips: ['Screw hands into the ground to create external shoulder rotation torque.'],
    commonMistakes: ['Sagging hips', 'Flaring elbows outward like a T'],
    breathing: 'Inhale going down; exhale pushing up.'
  },

  // =================== BACK ===================
  {
    id: 'deadlift',
    name: 'Conventional Deadlift',
    muscle: 'Back',
    secondary: ['Glutes', 'Hamstrings', 'Traps', 'Core'],
    equipment: 'Barbell',
    type: 'strength',
    videoUrl: 'https://www.youtube-nocookie.com/embed/op9kVnSso6Q',
    thumbnailUrl: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Stand with feet hip-width apart, barbell over mid-foot (1 inch from shins).',
      'Hinge hips back and grip bar just outside knees. Pull chest up and pack lats tightly.',
      'Take deep belly breath, brace core, and drive feet through floor.',
      'Keep bar dragging close to shins and thighs until standing tall at full hip extension.'
    ],
    formTips: ['Engage lats as if squeezing oranges in your armpits before pulling.'],
    commonMistakes: ['Rounding lumbar lower back', 'Hyperextending spine at lockout'],
    breathing: 'Valsalva maneuver: deep diaphragmatic inhale and brace before pull; exhale past lockout.'
  },
  {
    id: 'barbell_row',
    name: 'Bent-Over Barbell Row',
    muscle: 'Back',
    secondary: ['Biceps', 'Rear Delts', 'Rhomboids'],
    equipment: 'Barbell',
    type: 'strength',
    videoUrl: 'https://www.youtube-nocookie.com/embed/FWJR5Ve8gkQ',
    thumbnailUrl: 'https://images.unsplash.com/photo-1534367507873-d2d7e24c797f?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Hinge hips back to a 45-degree torso angle with slight knee bend and neutral spine.',
      'Hold barbell with overhand grip slightly wider than shoulder-width.',
      'Pull elbows back towards hips, bringing bar to touch lower ribcage/navel.',
      'Pause for a fraction of a second, then lower under control.'
    ],
    formTips: ['Pull through your elbows rather than yanking with biceps.'],
    commonMistakes: ['Using momentum to bounce torso upright'],
    breathing: 'Exhale rowing bar upward; inhale lowering down.'
  },
  {
    id: 'lat_pulldown',
    name: 'Lat Pulldown',
    muscle: 'Back',
    secondary: ['Biceps', 'Rear Delts'],
    equipment: 'Cable',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/CAwf7n6Luuc',
    thumbnailUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Sit facing cable machine with thigh pads snug over knees. Grip wide bar outside shoulders.',
      'Arch upper chest slightly towards the ceiling with shoulders pulled down.',
      'Drive elbows down and back to pull bar down to collarbone level.',
      'Allow bar to slowly rise back up to feel a deep lat stretch at top.'
    ],
    formTips: ['Depress shoulder blades before bending elbows to engage lats.'],
    commonMistakes: ['Leaning back 45 degrees and turning into a row'],
    breathing: 'Exhale pulling bar down; inhale returning bar to top.'
  },
  {
    id: 'pullups',
    name: 'Pull-ups / Chin-ups',
    muscle: 'Back',
    secondary: ['Biceps', 'Forearms', 'Core'],
    equipment: 'Bodyweight',
    type: 'strength',
    videoUrl: 'https://www.youtube-nocookie.com/embed/eGo4IYlbE5g',
    thumbnailUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Hang from bar with hands slightly wider than shoulders, arms fully extended.',
      'Initiate pull by retracting scapulae downward.',
      'Pull yourself upward until chin clears the bar.',
      'Lower under control to a full dead hang.'
    ],
    formTips: ['Avoid swinging legs or kipping.'],
    commonMistakes: ['Cutting range of motion short at bottom'],
    breathing: 'Exhale on upward pull; inhale descending.'
  },

  // =================== LEGS ===================
  {
    id: 'barbell_squat',
    name: 'Barbell Back Squat',
    muscle: 'Legs',
    secondary: ['Glutes', 'Lower Back', 'Core', 'Hamstrings'],
    equipment: 'Barbell',
    type: 'strength',
    videoUrl: 'https://www.youtube-nocookie.com/embed/bEv6CCg2BC8',
    thumbnailUrl: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Step under bar resting across upper traps (high bar) or rear delts (low bar).',
      'Unrack, take 2-3 steps back, and set feet shoulder-width with toes angled slightly out.',
      'Break at hips and knees simultaneously, descending until hip crease is below top of knees.',
      'Drive aggressively through mid-foot to stand up, keeping knees tracking over toes.'
    ],
    formTips: ['Keep chest up and brace core as if anticipating a punch.'],
    commonMistakes: ['Knees caving inward (valgus collapse)', 'Heels lifting off ground'],
    breathing: 'Deep diaphragmatic inhale at top; brace throughout descent; exhale rising past sticking point.'
  },
  {
    id: 'leg_press',
    name: 'Leg Press',
    muscle: 'Legs',
    secondary: ['Glutes', 'Quads'],
    equipment: 'Machine',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/IZxyjW7MPJQ',
    thumbnailUrl: 'https://images.unsplash.com/photo-1434682881908-b43d0467b798?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Sit firmly in leg press machine with hips and lower back pressed against seat pad.',
      'Place feet shoulder-width apart on the sled platform.',
      'Release safety handles and lower the weight until knees form a 90-degree angle.',
      'Press through whole foot to return to start without locking out knees.'
    ],
    formTips: ['Never let lower back round off the seat pad at bottom of movement.'],
    commonMistakes: ['Hyperextending and locking out knees aggressively at top'],
    breathing: 'Inhale lowering sled; exhale pressing up.'
  },
  {
    id: 'romanian_deadlift',
    name: 'Romanian Deadlift (RDL)',
    muscle: 'Legs',
    secondary: ['Hamstrings', 'Glutes', 'Lower Back'],
    equipment: 'Barbell',
    type: 'strength',
    videoUrl: 'https://www.youtube-nocookie.com/embed/JCXUYuzwNrM',
    thumbnailUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Hold barbell at hip height with soft knee bend.',
      'Push hips directly backward towards the wall behind you while keeping bar close to legs.',
      'Lower bar until you feel a deep hamstring stretch (usually mid-shin).',
      'Drive hips forward and contract glutes to return to standing.'
    ],
    formTips: ['Think of moving your hips horizontally back and forth rather than bending down.'],
    commonMistakes: ['Squatting the weight instead of hinging hips'],
    breathing: 'Inhale hinging back; exhale snapping hips forward.'
  },

  // =================== SHOULDERS ===================
  {
    id: 'overhead_press',
    name: 'Overhead Barbell Press (OHP)',
    muscle: 'Shoulders',
    secondary: ['Triceps', 'Upper Chest', 'Core'],
    equipment: 'Barbell',
    type: 'strength',
    videoUrl: 'https://www.youtube-nocookie.com/embed/2yjwXTZQDDI',
    thumbnailUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Rest barbell on front deltoids with hands just outside shoulders and forearms vertical.',
      'Squeeze glutes and brace core tightly.',
      'Tilt head back slightly to clear chin, and press bar vertically straight overhead.',
      'Push head forward through window created by arms once bar clears forehead.'
    ],
    formTips: ['Keep glutes locked to prevent excessive lumbar arching.'],
    commonMistakes: ['Bending backward excessively', 'Pressing bar too far in front of head'],
    breathing: 'Inhale and brace before press; exhale as bar reaches full lockout.'
  },
  {
    id: 'lateral_raises',
    name: 'Dumbbell Lateral Raises',
    muscle: 'Shoulders',
    secondary: ['Side Delts'],
    equipment: 'Dumbbell',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/3VcKaXpzqRo',
    thumbnailUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Stand with dumbbells at sides with a slight forward torso lean (~10 degrees).',
      'Raise dumbbells out to sides leading with your elbows until parallel with ground.',
      'Pause for a half second at the peak of contraction.',
      'Lower slowly over 2-3 seconds resisting the weight.'
    ],
    formTips: ['Think of pouring water from a pitcher at top to isolate lateral head.'],
    commonMistakes: ['Swinging body to throw weights up', 'Shrugging traps up to neck'],
    breathing: 'Exhale raising dumbbells; inhale lowering down.'
  },

  // =================== ARMS ===================
  {
    id: 'barbell_curl',
    name: 'Barbell Bicep Curl',
    muscle: 'Arms',
    secondary: ['Biceps', 'Brachialis', 'Forearms'],
    equipment: 'Barbell',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/kwG2ipFRgfo',
    thumbnailUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Hold barbell shoulder-width with underhand grip, standing upright.',
      'Pin elbows to sides and curl bar upward contracting biceps.',
      'Squeeze hard at top without letting elbows drift forward.',
      'Lower under control to full arm extension.'
    ],
    formTips: ['Keep elbows anchored to torso like hinges.'],
    commonMistakes: ['Swinging lower back to heave weight upward'],
    breathing: 'Exhale curling up; inhale lowering down.'
  },
  {
    id: 'tricep_rope_pushdown',
    name: 'Tricep Rope Pushdowns',
    muscle: 'Arms',
    secondary: ['Triceps Lateral & Medial Head'],
    equipment: 'Cable',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/vB5OHsJ3EME',
    thumbnailUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Attach rope to high cable pulley. Grip rope with neutral grip, elbows tucked at sides.',
      'Extend arms downward by contracting triceps.',
      'Spread rope handles apart at bottom lockout for maximum tricep peak contraction.',
      'Return up to 90 degrees elbow bend under control.'
    ],
    formTips: ['Spreading the rope at bottom activates the lateral tricep head.'],
    commonMistakes: ['Letting elbows swing forward and backward'],
    breathing: 'Exhale pushing down; inhale returning up.'
  },
  {
    id: 'hammer_curls',
    name: 'Dumbbell Hammer Curls',
    muscle: 'Arms',
    secondary: ['Brachialis', 'Forearms', 'Biceps'],
    equipment: 'Dumbbell',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/zC3nLlEvin4',
    thumbnailUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Stand tall holding a pair of dumbbells at sides with a neutral grip (palms facing inward).',
      'Keeping elbows pinned to ribs, curl dumbbells upward toward anterior shoulders.',
      'Hold the peak squeeze for 1 second to maximize brachialis recruitment.',
      'Slowly lower dumbbells under complete eccentric control back to sides.'
    ],
    formTips: ['Keep wrists locked straight; do not let them curl inward.'],
    commonMistakes: ['Swinging torso or hip thrusting to move heavy weights'],
    breathing: 'Exhale lifting dumbbells; inhale lowering down.'
  },
  {
    id: 'skull_crushers',
    name: 'Lying Triceps Extension (Skull Crushers)',
    muscle: 'Arms',
    secondary: ['Triceps Long Head', 'Forearms'],
    equipment: 'Barbell',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/d_KZxkY_0cM',
    thumbnailUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Lie on flat bench gripping EZ bar with close overhand grip, arms vertical over chest.',
      'Slightly angle upper arms back toward head (~10 degrees) to keep tension on triceps.',
      'Hinge only at elbows to lower bar towards forehead or crown of head.',
      'Contract triceps powerfully to extend arms back to start without flaring elbows.'
    ],
    formTips: ['Angling upper arms slightly back prevents tension loss at lockout.'],
    commonMistakes: ['Letting elbows flare wide out to the sides'],
    breathing: 'Inhale lowering to forehead; exhale pressing up.'
  },

  // =================== MORE LEGS ===================
  {
    id: 'leg_extension',
    name: 'Seated Leg Extensions',
    muscle: 'Legs',
    secondary: ['Quadriceps Rectus Femoris'],
    equipment: 'Machine',
    type: 'isolation',
    videoUrl: 'https://www.youtube-nocookie.com/embed/YyvSfVjQeL0',
    thumbnailUrl: 'https://images.unsplash.com/photo-1434682881908-b43d0467b798?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Adjust back rest so knee joints align with machine pivot axis. Pad rests on lower shins.',
      'Grip side handles to lock pelvis down firmly into seat pad.',
      'Extend legs upward until knees are fully straightened, squeezing quads aggressively at top.',
      'Lower weight slowly through eccentric phase for 2-3 seconds.'
    ],
    formTips: ['Pause at the very top for a 1-second quad contraction peak.'],
    commonMistakes: ['Kicking weights up with jerky momentum', 'Butt lifting off seat'],
    breathing: 'Exhale extending legs; inhale lowering down.'
  },
  {
    id: 'leg_curl',
    name: 'Lying Hamstring Leg Curls',
    muscle: 'Legs',
    secondary: ['Hamstrings', 'Calves'],
    equipment: 'Machine',
    type: 'isolation',
    videoUrl: 'https://www.youtube-nocookie.com/embed/ELOCsoDSmrg',
    thumbnailUrl: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Lie face down on machine with roller pad positioned just below calf muscles.',
      'Grip front handles and press hips firmly against bench pad to prevent lower back arch.',
      'Curl heels up towards glutes as far as possible, flexing hamstrings tightly.',
      'Slowly return down until knees reach near full extension.'
    ],
    formTips: ['Keep toes pointed slightly forward or dorsiflexed to emphasize hamstrings.'],
    commonMistakes: ['Hips lifting off bench when weights get heavy'],
    breathing: 'Exhale curling heels to glutes; inhale releasing down.'
  },
  {
    id: 'bulgarian_split_squat',
    name: 'Bulgarian Split Squat',
    muscle: 'Legs',
    secondary: ['Glutes', 'Quads', 'Hamstrings', 'Core'],
    equipment: 'Dumbbell',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/2C-uNgKwPLE',
    thumbnailUrl: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Stand 2-3 feet in front of a flat bench. Place top of one foot laces-down on bench.',
      'Hold dumbbells at sides with tall torso and braced core.',
      'Descend by bending front knee until front thigh is roughly parallel to floor.',
      'Drive through front heel and mid-foot to stand back up.'
    ],
    formTips: ['Slight forward torso lean targets glutes; upright torso targets quads.'],
    commonMistakes: ['Placing front foot too close to bench (cramps knee joint)'],
    breathing: 'Inhale descending; exhale driving up.'
  },
  {
    id: 'standing_calf_raise',
    name: 'Standing Calf Raises',
    muscle: 'Legs',
    secondary: ['Gastrocnemius', 'Soleus'],
    equipment: 'Machine',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/gwLzBJYoWlI',
    thumbnailUrl: 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Position shoulders under padded levers on calf machine, balls of feet on platform edge.',
      'Lower heels deeply below platform level to get a full calf stretch. Hold stretch for 2 seconds.',
      'Drive upward through big toes onto balls of feet into maximum peak ankle plantarflexion.',
      'Hold top contraction for 1 full second before lowering slowly.'
    ],
    formTips: ['Pausing at bottom eliminates Achilles tendon elastic bounce.'],
    commonMistakes: ['Bouncing rapidly without pausing in stretched position'],
    breathing: 'Exhale rising on toes; inhale sinking heels low.'
  },

  // =================== MORE BACK & SHOULDERS ===================
  {
    id: 'seated_cable_row',
    name: 'Seated Cable Row',
    muscle: 'Back',
    secondary: ['Rhomboids', 'Middle Traps', 'Lats', 'Biceps'],
    equipment: 'Cable',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/GZbfZ033f74',
    thumbnailUrl: 'https://images.unsplash.com/photo-1534367507873-d2d7e24c797f?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Sit on cable bench with feet on footplates, knees slightly bent (never locked).',
      'Grip V-bar handle with arms extended. Sit upright with chest lifted and shoulders back.',
      'Pull handle back toward belly button, driving elbows backward and pinching shoulder blades.',
      'Pause for 1 second, then slowly let arms extend forward feeling a deep mid-back stretch.'
    ],
    formTips: ['Keep torso steady at ~90 degrees; avoid rocking forward and backward excessively.'],
    commonMistakes: ['Leaning way back to heave weight with lower back momentum'],
    breathing: 'Exhale rowing to abdomen; inhale stretching forward.'
  },
  {
    id: 'face_pulls',
    name: 'Cable Face Pulls',
    muscle: 'Shoulders',
    secondary: ['Rear Delts', 'Rotator Cuff', 'Upper Traps'],
    equipment: 'Cable',
    type: 'hypertrophy',
    videoUrl: 'https://www.youtube-nocookie.com/embed/rep-qVOkqgk',
    thumbnailUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Set pulley to upper chest/eye height with rope attachment. Grip rope with thumbs pointing back.',
      'Step back to tension cable. Pull rope directly toward face while separating hands.',
      'Finish with elbows flared high and hands rotated back beside ears (external shoulder rotation).',
      'Hold for 1 second, then control back to full extension.'
    ],
    formTips: ['External rotation at the end of the pull protects shoulders and activates rear delts.'],
    commonMistakes: ['Pulling downward towards chin like a row', 'Using too much weight'],
    breathing: 'Exhale pulling to face; inhale returning arms.'
  },
  {
    id: 'db_shoulder_press',
    name: 'Seated Dumbbell Shoulder Press',
    muscle: 'Shoulders',
    secondary: ['Front Delts', 'Triceps', 'Upper Chest'],
    equipment: 'Dumbbell',
    type: 'strength',
    videoUrl: 'https://www.youtube-nocookie.com/embed/qEwKCR5JCog',
    thumbnailUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Sit on bench set to 75-85 degree upright angle with dumbbells at shoulder height.',
      'Keep wrists straight above elbows in scapular plane (elbows angled ~30 degrees forward).',
      'Press dumbbells vertically overhead until arms are extended without clanking weights together.',
      'Lower smoothly until dumbbells reach ear/chin level.'
    ],
    formTips: ['Pressing in scapular plane avoids impingement of rotator cuff.'],
    commonMistakes: ['Flaring elbows straight out to sides at 90 degrees', 'Arching lower back off bench'],
    breathing: 'Inhale lowering dumbbells; exhale pressing overhead.'
  },

  // =================== CORE ===================
  {
    id: 'hanging_leg_raise',
    name: 'Hanging Leg Raises',
    muscle: 'Core',
    secondary: ['Abs', 'Hip Flexors', 'Grip'],
    equipment: 'Bodyweight',
    type: 'strength',
    videoUrl: 'https://www.youtube-nocookie.com/embed/hdng3Nm1x_E',
    thumbnailUrl: 'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Hang from pull-up bar with overhand grip and engaged shoulders (do not dead hang loose).',
      'Keeping legs straight (or knees bent for progression), contract abdominals to raise feet to hip height or bar.',
      'Tilt pelvis upward at top of movement to fully engage rectus abdominis.',
      'Slowly lower legs over 2-3 seconds without swinging or using pendulum momentum.'
    ],
    formTips: ['Posterior pelvic tilt at the top is what actually curls and flexes the abdominals.'],
    commonMistakes: ['Swinging legs back and forth using hip momentum instead of abs'],
    breathing: 'Exhale curling legs up; inhale lowering down.'
  },
  {
    id: 'ab_wheel_rollout',
    name: 'Ab Wheel Rollouts',
    muscle: 'Core',
    secondary: ['Rectus Abdominis', 'Lats', 'Serratus'],
    equipment: 'Bodyweight',
    type: 'strength',
    videoUrl: 'https://www.youtube-nocookie.com/embed/rqiTPdK1cWg',
    thumbnailUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=600&auto=format&fit=crop&q=80',
    instructions: [
      'Kneel on mat holding ab wheel handles directly underneath shoulders with arms locked.',
      'Brace core and tuck tailbone into posterior pelvic tilt (slight round in upper back).',
      'Roll wheel forward smoothly extending hips and arms forward until body is nearly flat.',
      'Pull through lats and contract core tightly to pull wheel back under shoulders.'
    ],
    formTips: ['Never allow lower back to hyperextend or sag toward the ground.'],
    commonMistakes: ['Arching lower back into a swayback, causing lumbar strain'],
    breathing: 'Inhale rolling out; exhale squeezing abs to roll back.'
  }
];

export const PRESET_ROUTINES = [
  {
    id: 'ppl_push',
    name: 'Push (Chest, Shoulders & Triceps)',
    category: 'Push Pull Legs',
    description: 'Hypertrophy and strength focus for anterior pressing muscles.',
    exercises: [
      { exerciseId: 'bench_press', targetSets: 4, targetReps: '6-8', defaultRest: 90 },
      { exerciseId: 'incline_db_press', targetSets: 3, targetReps: '8-10', defaultRest: 75 },
      { exerciseId: 'overhead_press', targetSets: 3, targetReps: '8-10', defaultRest: 75 },
      { exerciseId: 'lateral_raises', targetSets: 4, targetReps: '12-15', defaultRest: 60 },
      { exerciseId: 'tricep_rope_pushdown', targetSets: 3, targetReps: '10-12', defaultRest: 60 },
      { exerciseId: 'dips_chest', targetSets: 3, targetReps: '8-10', defaultRest: 75 },
      { exerciseId: 'cable_crossover', targetSets: 3, targetReps: '12-15', defaultRest: 60 }
    ]
  },
  {
    id: 'ppl_pull',
    name: 'Pull (Back, Rear Delts & Biceps)',
    category: 'Push Pull Legs',
    description: 'Back thickness, width, and arm sculpting session.',
    exercises: [
      { exerciseId: 'deadlift', targetSets: 3, targetReps: '5', defaultRest: 120 },
      { exerciseId: 'lat_pulldown', targetSets: 4, targetReps: '8-10', defaultRest: 75 },
      { exerciseId: 'barbell_row', targetSets: 3, targetReps: '8-10', defaultRest: 75 },
      { exerciseId: 'pullups', targetSets: 3, targetReps: '8', defaultRest: 75 },
      { exerciseId: 'barbell_curl', targetSets: 3, targetReps: '10-12', defaultRest: 60 }
    ]
  },
  {
    id: 'ppl_legs',
    name: 'Legs & Core Domination',
    category: 'Push Pull Legs',
    description: 'Heavy quad, hamstring, and glute development.',
    exercises: [
      { exerciseId: 'barbell_squat', targetSets: 4, targetReps: '6-8', defaultRest: 120 },
      { exerciseId: 'romanian_deadlift', targetSets: 3, targetReps: '8-10', defaultRest: 90 },
      { exerciseId: 'leg_press', targetSets: 3, targetReps: '10-12', defaultRest: 75 }
    ]
  }
];

export const INITIAL_USER_PROFILE = {
  name: 'Athlete 1',
  streak: 12,
  currentWeightKg: 61.0,
  weightChangeKg: 1.2,
  muscleMassKg: 54.5,
  bodyFatPercent: 14.2,
  bodyFatChangePercent: -0.8,
  targetWeightKg: 65.0,
  startingWeightKg: 59.8,
  heightCm: 175,
  unitSystem: 'metric',
  dailyCalorieGoal: 2800,
  dailyProteinGoal: 160,
  dailyCarbsGoal: 320,
  dailyFatGoal: 90,
  dailyWaterGoalMl: 3500
};
