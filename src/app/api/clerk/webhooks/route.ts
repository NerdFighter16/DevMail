import { db } from "@/server/db";
export const POST = async (req: Request) => {
    const { data } = await req.json();
    console.log("clerk received webhook ", data);
    const imageUrl = data.image_url;
    const firstName = data.first_name;
    const lastName = data.last_name;
    const emailAdress = data.email_addresses[0].email_address;
    const id = data.id;

    await db.user.create({
        data: {
            id: id,
            firstName: firstName,
            lastName: lastName,
            emailAdress: emailAdress,
            imageUrl: imageUrl,
        }
    });

    console.log("user created", id);

    return new Response('Webhook received', { status: 200 });
}