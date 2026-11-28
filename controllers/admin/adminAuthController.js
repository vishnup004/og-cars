export const adminLogin = async (req, res) => {
    const {email, password} = req.body;

    if(email == process.env.ADMIN_EMAIL && password == process.env.ADMIN_PASSWORD){
        req.session.adminAuth = email;
        return res.redirect("/admin/home");
    }
}
