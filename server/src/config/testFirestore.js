const { db } = require('./firebaseAdmin');

async function testFirestore() {
  try {
    const collections = await db.listCollections();

    console.log('Firestore connection: SUCCESS');
    console.log('Project: mama-gul-communication');
    console.log(
      'Existing collections:',
      collections.length
        ? collections.map((collection) => collection.id)
        : 'No collections found yet'
    );
  } catch (error) {
    console.error('Firestore connection: FAILED');
    console.error(error.message);
    process.exitCode = 1;
  }
}

testFirestore();